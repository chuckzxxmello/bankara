import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db.js';
import { makeServer } from '../src/server.js';
import { totpAt } from '../src/identity-crypto.js';

describe('ported identity and demo wallet',()=>{
  it('authenticates, enforces TOTP and owner isolation, and keeps demo funds separate',async()=>{
    const store=openDb(':memory:'),app=makeServer(store);
    const headers={host:'127.0.0.1:5151','x-bankara-local':'1',cookie:''};
    const post=(url:string,payload:object={})=>app.inject({method:'POST',url,headers,payload});
    const get=(url:string)=>app.inject({url,headers});
    const credentials={email:'owner@example.test',password:'Strong!Password1'};
    const cookie=(res:{headers:Record<string,unknown>})=>String(res.headers['set-cookie']).split(';')[0];
    try{
      expect((await get('/api/accounts')).statusCode).toBe(401);
      expect((await post('/api/auth/register',credentials)).statusCode).toBe(201);
      const login=await post('/api/auth/login',credentials);
      expect(login.statusCode).toBe(200);headers.cookie=cookie(login);
      expect((await get('/api/auth/profile')).json().is_owner).toBe(true);
      const setup=await post('/api/mfa/setup');expect(setup.statusCode).toBe(200);
      const secret=setup.json().secret as string;
      const step=Math.floor(Date.now()/30000);
      const verify=await post('/api/mfa/verify',{code:totpAt(secret,step-1)});
      expect(verify.statusCode).toBe(200);headers.cookie=cookie(verify);
      expect((await post('/api/auth/logout')).statusCode).toBe(200);headers.cookie='';
      const pending=await post('/api/auth/login',credentials);
      expect(pending.json().status).toBe('mfa_required');
      expect((await get('/api/accounts')).statusCode).toBe(401);
      const challenge={mfa_token:pending.json().mfa_token,code:totpAt(secret,step)};
      const completed=await post('/api/auth/mfa-login',challenge);
      expect(completed.statusCode).toBe(200);headers.cookie=cookie(completed);
      expect((await post('/api/mfa-login',challenge)).statusCode).toBe(404);
      expect((await post('/api/auth/mfa-login',challenge)).statusCode).toBe(401);
      expect((await post('/api/demo-funds')).statusCode).toBe(200);
      expect((await get('/api/balance')).json().balance).toBe('100.00');
      expect((await get('/api/summary')).json()).toEqual([]);
      const second={email:'demo@example.test',password:'Strong!Password2'};
      expect((await post('/api/auth/register',second)).statusCode).toBe(201);
      expect((await post('/api/transfer',{email:second.email,amount:'12.34'})).statusCode).toBe(200);
      expect((await get('/api/balance')).json().balance).toBe('87.66');
      headers.cookie=cookie(await post('/api/auth/login',second));
      expect((await get('/api/accounts')).statusCode).toBe(403);
      expect((await get('/api/balance')).json().balance).toBe('12.34');
    }finally{await app.close();}
  });
  it('matches the RFC 6238 SHA-1 test vector reduced to six digits',()=>{
    expect(totpAt('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',1)).toBe('287082');
  });
});
