import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Store } from './db.js';
import { identity, IdentityError } from './identity.js';

export function demoWallet(app:FastifyInstance,{sqlite}:Store,auth:ReturnType<typeof identity>){
  const balance=(id:string)=>{
    let total=0n;
    const rows=sqlite.prepare('SELECT sender_id,receiver_id,amount_minor FROM demo_wallet_entries WHERE sender_id=? OR receiver_id=?').all(id,id) as {sender_id:string|null;receiver_id:string;amount_minor:number}[];
    for(const r of rows){if(r.receiver_id===id)total+=BigInt(r.amount_minor);if(r.sender_id===id)total-=BigInt(r.amount_minor);}
    return total;
  };
  const format=(n:bigint)=>(n<0n?'-':'')+( (n<0n?-n:n)/100n).toString()+'.'+((n<0n?-n:n)%100n).toString().padStart(2,'0');
  function add(sender:string|null,receiver:string,amount:number){
    const id=randomUUID();
    sqlite.prepare('INSERT INTO demo_wallet_entries VALUES(?,?,?,?,?)').run(id,sender,receiver,amount,new Date().toISOString());
    return {status:'success',tx_id:id};
  }
  app.get('/api/balance',req=>({status:'success',balance:format(balance(auth.requireUser(req).id))}));
  app.get('/api/transactions',req=>{
    const u=auth.requireUser(req);
    const rows=sqlite.prepare(`SELECT t.*,s.email AS sender_email,r.email AS receiver_email FROM demo_wallet_entries t LEFT JOIN local_users s ON s.id=t.sender_id JOIN local_users r ON r.id=t.receiver_id WHERE t.sender_id=? OR t.receiver_id=? ORDER BY t.created_at DESC,t.id DESC`).all(u.id,u.id) as {id:string;sender_id:string|null;receiver_id:string;amount_minor:number;created_at:string;sender_email:string|null;receiver_email:string}[];
    return {status:'success',transactions:rows.map(r=>({id:r.id,amount:format(BigInt(r.amount_minor)),created_at:r.created_at,type:r.sender_id===u.id?'sent':'received',counterparty:r.sender_id===u.id?r.receiver_email:r.sender_email||'Demo funds'}))};
  });
  app.post('/api/demo-funds',req=>add(null,auth.requireUser(req).id,10000));
  app.post('/api/transfer',req=>{
    const u=auth.requireUser(req);
    const b=z.object({email:z.string().trim().email().max(254).transform(x=>x.toLowerCase()),amount:z.string().regex(/^\d{1,11}(?:\.\d{1,2})?$/)}).strict().parse(req.body);
    const [whole,fraction='']=b.amount.split('.');
    const minor=BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));
    if(minor<=0n||minor>1000000000000n)throw new IdentityError('Invalid amount');
    return sqlite.transaction(()=>{
      const receiver=auth.userByEmail(b.email);
      if(!receiver||receiver.id===u.id)throw new IdentityError('Choose a different registered demo recipient');
      if(balance(u.id)<minor)throw new IdentityError('Insufficient demo funds');
      return add(u.id,receiver.id,Number(minor));
    }).immediate();
  });
}
