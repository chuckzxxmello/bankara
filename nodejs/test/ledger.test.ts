import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db.js';
import { makeServer } from '../src/server.js';

describe('financial foundation', () => {
  it('keeps transfers neutral, rejects mixed currencies and writes audit events atomically', async () => {
    const store = openDb(':memory:');
    const app = makeServer(store);
    const headers = { cookie:'', host: '127.0.0.1:5151', 'x-bankara-local': '1' };
    const post = (url: string, payload: object) => app.inject({ method: 'POST', url, headers, payload });
    try {
      await post('/api/auth/register',{email:'owner@example.test',password:'Strong!Password1'});
      const login=await post('/api/auth/login',{email:'owner@example.test',password:'Strong!Password1'});
      expect(login.statusCode).toBe(200);
      headers.cookie=String(login.headers['set-cookie']).split(';')[0];
      const account = (name: string, currency: string, openingMinor: number) => post('/api/accounts', { name, kind: 'bank', currency, openingMinor });
      const a = await account('A','PHP',10000), b = await account('B','PHP',0), c = await account('C','USD',500);
      expect([a.statusCode,b.statusCode,c.statusCode]).toEqual([201,201,201]);
      const [sourceId,destinationId,foreignId] = [a,b,c].map(r => r.json().id);
      const base = { currency:'PHP', amountMinor:2500, category:'Test', description:'Test entry', occurredOn:'2026-01-01' };
      expect((await post('/api/journal', { ...base, kind:'transfer', sourceId,destinationId })).statusCode).toBe(201);
      expect((await post('/api/journal', { ...base, kind:'transfer', sourceId,destinationId:foreignId })).statusCode).toBe(400);
      expect((await post('/api/journal', { ...base, kind:'expense', sourceId,destinationId:null,amountMinor:1.5 })).statusCode).toBe(400);
      expect((await post('/api/journal', { ...base, kind:'income', sourceId:null,destinationId,amountMinor:1000 })).statusCode).toBe(201);
      expect((await post('/api/journal', { ...base, kind:'expense', sourceId,destinationId:null,amountMinor:500 })).statusCode).toBe(201);
      const accounts = (await app.inject({ url:'/api/accounts', headers })).json();
      expect(accounts.find((x: {id:string}) => x.id===sourceId).balanceMinor).toBe('7000');
      expect(accounts.find((x: {id:string}) => x.id===destinationId).balanceMinor).toBe('3500');
      const summary = (await app.inject({ url:'/api/summary',headers })).json();
      expect(summary.find((x: {currency:string})=>x.currency==='PHP')).toEqual({currency:'PHP',balanceMinor:'10500',incomeMinor:'1000',expenseMinor:'500',netFlowMinor:'500'});
      expect(summary.find((x: {currency:string})=>x.currency==='USD').balanceMinor).toBe('500');
      expect(store.sqlite.prepare('SELECT count(*) AS n FROM audit_events').get()).toEqual({ n:6 });
      expect((await app.inject({url:'/api/accounts',headers:{host:'evil.example','x-bankara-local':'1'}})).statusCode).toBe(403);
      expect((await app.inject({url:'/api/accounts',headers:{host:'127.0.0.1:5151'}})).statusCode).toBe(403);
    } finally { await app.close(); }
  });
});
