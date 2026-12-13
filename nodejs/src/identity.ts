import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Store } from './db.js';
import { digest, randomToken, hashPassword, checkPassword, newTotpSecret, matchingStep } from './identity-crypto.js';

type User = {id:string;email:string;password_hash:string;is_owner:number;email_verified:number;mfa_secret:string|null;mfa_enabled:number;last_totp_step:number;failed_attempts:number;lock_until:number;disabled:number};
type Purpose = 'session'|'mfa'|'verify'|'reset'|'change';
type Token = {digest:string;user_id:string;pending_hash:string|null};
export class IdentityError extends Error {
  constructor(message:string, public status=400){super(message);}
}
const email=z.string().trim().email().max(254).transform(v=>v.toLowerCase());
const password=z.string().min(1).max(256);
const strong=password.min(8).regex(/[A-Z]/).regex(/[^a-zA-Z0-9]/);
const code=z.string().regex(/^\d{6}$/);
const token=z.string().regex(/^[a-f0-9]{64}$/);
const success={status:'success'};
const cookieName='bankara_local_session';
const dummyHash=hashPassword(randomToken());

export function identity(app:FastifyInstance,{sqlite}:Store){
  const userById=(id:string)=>sqlite.prepare('SELECT * FROM local_users WHERE id=? AND disabled=0').get(id) as User|undefined;
  const userByEmail=(value:string)=>sqlite.prepare('SELECT * FROM local_users WHERE email=? AND disabled=0').get(value) as User|undefined;
  const remove=(id:string,purpose?:Purpose)=>purpose?sqlite.prepare('DELETE FROM local_tokens WHERE user_id=? AND purpose=?').run(id,purpose):sqlite.prepare('DELETE FROM local_tokens WHERE user_id=?').run(id);
  function issue(id:string,purpose:Purpose,minutes:number,pendingHash:string|null=null){
    sqlite.prepare('DELETE FROM local_tokens WHERE expires_at<=?').run(Date.now());
    if(purpose!=='session') remove(id,purpose);
    const value=randomToken();
    sqlite.prepare('INSERT INTO local_tokens VALUES(?,?,?,?,?)').run(digest(value),id,purpose,Date.now()+minutes*60000,pendingHash);
    return value;
  }
  function lookup(value:string,purpose:Purpose){
    return sqlite.prepare('SELECT digest,user_id,pending_hash FROM local_tokens WHERE digest=? AND purpose=? AND expires_at>?').get(digest(value),purpose,Date.now()) as Token|undefined;
  }
  const cookie=(req:FastifyRequest)=>req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
  const clear=(reply:FastifyReply)=>reply.header('Set-Cookie',cookieName+'=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  const profile=(u:User)=>({email:u.email,email_verified:!!u.email_verified,mfa_enabled:!!u.mfa_enabled,is_owner:!!u.is_owner});
  function requireUser(req:FastifyRequest,owner=false){
    const t=lookup(cookie(req),'session');
    const u=t&&userById(t.user_id);
    if(!u)throw new IdentityError('Authentication required',401);
    if(owner&&!u.is_owner)throw new IdentityError('Only the local financial owner can access personal records',403);
    return u;
  }
  function login(u:User,reply:FastifyReply){
    const value=issue(u.id,'session',1440);
    reply.header('Set-Cookie',cookieName+'='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400');
    return {...success,user_id:u.id,...profile(u)};
  }
  function localLink(req:FastifyRequest,path:string,value:string){
    const origin=req.headers.origin;
    const base=origin&&/^http:\/\/(localhost|127\.0\.0\.1):(3000|4173|5151)$/.test(origin)?origin:'http://127.0.0.1:5151';
    console.log('Bankara local-only '+path+' link: '+base+'/'+path+'?token='+value);
  }
  function locked(u:User,reply:FastifyReply){
    if(u.lock_until<=Date.now())return false;
    reply.code(429).send({status:'locked',message:'Too many failed attempts.',cooldown_remaining:Math.ceil((u.lock_until-Date.now())/1000)});
    return true;
  }
  function fail(u:User,reply:FastifyReply){
    const attempts=u.failed_attempts+1, minutes=attempts>=7?10:attempts>=5?5:attempts>=3?1:0;
    const until=minutes?Date.now()+minutes*60000:0;
    sqlite.prepare('UPDATE local_users SET failed_attempts=?,lock_until=? WHERE id=?').run(attempts,until,u.id);
    if(minutes){remove(u.id,'mfa');remove(u.id,'session');clear(reply);reply.code(429).send({status:'locked',message:'Too many failed attempts.',cooldown_remaining:minutes*60});}
    else reply.code(401).send({error:'Invalid credentials or authenticator code'});
  }
  const resetFailures=(id:string)=>sqlite.prepare('UPDATE local_users SET failed_attempts=0,lock_until=0 WHERE id=?').run(id);
  const verifyCode=(u:User,value:string)=>{
    if(!u.mfa_secret)return false;
    const step=matchingStep(u.mfa_secret,value,u.last_totp_step);
    if(step===null)return false;
    return sqlite.prepare('UPDATE local_users SET last_totp_step=? WHERE id=? AND last_totp_step<?').run(step,u.id,step).changes===1;
  };
  // Small local rate limit for public identity endpoints; persistent account lockout handles known users.
  let windowStart=Date.now(),requests=0;
  app.addHook('onRequest',async(req,reply)=>{
    if(!/^\/api\/(auth|mfa)\//.test(req.url)||req.method==='GET')return;
    if(Date.now()-windowStart>=60000){windowStart=Date.now();requests=0;}
    if(++requests>40)return reply.code(429).send({error:'Too many requests',message:'Try again in one minute.',cooldown_remaining:60});
  });
  app.post('/api/auth/register',(req,reply)=>{
    const b=z.object({email,password:strong}).strict().parse(req.body);
    const hashed=hashPassword(b.password);
    const result=sqlite.transaction(()=>{
      if(sqlite.prepare('SELECT id FROM local_users WHERE email=?').get(b.email))throw new IdentityError('Account already exists',409);
      const id=randomUUID();
      const owner=sqlite.prepare('SELECT id FROM local_users WHERE is_owner=1').get()?0:1;
      sqlite.prepare('INSERT INTO local_users(id,email,password_hash,is_owner) VALUES(?,?,?,?)').run(id,b.email,hashed,owner);
      return {id,verification:issue(id,'verify',60)};
    }).immediate();
    localLink(req,'verify-email',result.verification);
    return reply.code(201).send({...success,user_id:result.id});
  });
  app.post('/api/auth/login',(req,reply)=>{
    const b=z.object({email,password}).strict().parse(req.body);
    const u=userByEmail(b.email);
    if(!u){checkPassword(b.password,dummyHash);throw new IdentityError('Invalid credentials',401);}
    if(locked(u,reply))return;
    if(!checkPassword(b.password,u.password_hash))return fail(u,reply);
    if(u.mfa_enabled)return {...profile(u),status:'mfa_required',mfa_token:issue(u.id,'mfa',5)};
    resetFailures(u.id);return login(u,reply);
  });
  app.post('/api/auth/mfa-login',(req,reply)=>{
    const b=z.object({mfa_token:token,code}).strict().parse(req.body);
    const t=lookup(b.mfa_token,'mfa'),u=t&&userById(t.user_id);
    if(!u||!u.mfa_enabled)throw new IdentityError('Invalid or expired MFA challenge',401);
    if(locked(u,reply))return;
    if(!verifyCode(u,b.code))return fail(u,reply);
    remove(u.id,'mfa');resetFailures(u.id);return login(u,reply);
  });
  app.get('/api/auth/profile',req=>profile(requireUser(req)));
  app.post('/api/auth/logout',(req,reply)=>{
    sqlite.prepare("DELETE FROM local_tokens WHERE digest=? AND purpose='session'").run(digest(cookie(req)));
    clear(reply);return success;
  });
  app.post('/api/auth/verify-email',req=>{
    const b=z.object({token}).strict().parse(req.body);
    const t=lookup(b.token,'verify');
    if(!t||!userById(t.user_id))throw new IdentityError('Invalid or expired verification link');
    sqlite.transaction(()=>{sqlite.prepare('UPDATE local_users SET email_verified=1 WHERE id=?').run(t.user_id);remove(t.user_id,'verify');}).immediate();
    return success;
  });
  app.post('/api/auth/resend-verification',req=>{
    const u=requireUser(req);
    if(u.email_verified)throw new IdentityError('Already verified');
    localLink(req,'verify-email',issue(u.id,'verify',60));return success;
  });
  app.post('/api/auth/forgot-password',req=>{
    const b=z.object({email}).strict().parse(req.body),u=userByEmail(b.email);
    if(u)localLink(req,'reset-password',issue(u.id,'reset',15));
    return success;
  });
  function changePassword(id:string,hashed:string){
    sqlite.transaction(()=>{sqlite.prepare('UPDATE local_users SET password_hash=?,failed_attempts=0,lock_until=0 WHERE id=?').run(hashed,id);remove(id);}).immediate();
  }
  app.post('/api/auth/reset-password',(req,reply)=>{
    const b=z.object({token,new_password:strong}).strict().parse(req.body),t=lookup(b.token,'reset');
    if(!t||!userById(t.user_id))throw new IdentityError('Invalid or expired reset link');
    changePassword(t.user_id,hashPassword(b.new_password));clear(reply);return success;
  });
  app.post('/api/auth/request-password-change',(req,reply)=>{
    const u=requireUser(req),b=z.object({current_password:password,new_password:strong}).strict().parse(req.body);
    if(locked(u,reply))return;
    if(!checkPassword(b.current_password,u.password_hash))return fail(u,reply);
    resetFailures(u.id);
    localLink(req,'confirm-password-change',issue(u.id,'change',15,hashPassword(b.new_password)));
    return {...success,message:'Open the password confirmation link in the local server console.'};
  });
  app.post('/api/auth/confirm-password-change',(req,reply)=>{
    const b=z.object({token}).strict().parse(req.body),t=lookup(b.token,'change');
    if(!t?.pending_hash||!userById(t.user_id))throw new IdentityError('Invalid or expired confirmation link');
    changePassword(t.user_id,t.pending_hash);clear(reply);return success;
  });
  app.delete('/api/auth/delete-account',(req,reply)=>{
    const u=requireUser(req),b=z.object({password}).strict().parse(req.body);
    if(locked(u,reply))return;
    if(!checkPassword(b.password,u.password_hash))return fail(u,reply);
    // The personal ledger must not become orphaned or transferable by registration.
    if(u.is_owner)throw new IdentityError('The financial owner cannot be deleted in the application. Preserve and export records before any future owner reset.',409);
    sqlite.transaction(()=>{sqlite.prepare("UPDATE local_users SET disabled=1,password_hash='DISABLED',mfa_secret=NULL,mfa_enabled=0 WHERE id=?").run(u.id);remove(u.id);}).immediate();
    clear(reply);return success;
  });
  app.get('/api/mfa/status',req=>({mfa_enabled:!!requireUser(req).mfa_enabled}));
  app.post('/api/mfa/setup',req=>{
    const u=requireUser(req);
    if(u.mfa_enabled)throw new IdentityError('MFA already enabled');
    const secret=newTotpSecret();
    sqlite.prepare('UPDATE local_users SET mfa_secret=?,last_totp_step=-1 WHERE id=?').run(secret,u.id);
    return {secret,uri:'otpauth://totp/Bankara:'+encodeURIComponent(u.email)+'?secret='+secret+'&issuer=Bankara&algorithm=SHA1&digits=6&period=30'};
  });
  app.post('/api/mfa/verify',(req,reply)=>{
    const u=requireUser(req),b=z.object({code}).strict().parse(req.body);
    if(u.mfa_enabled)throw new IdentityError('MFA already enabled');
    if(locked(u,reply))return;
    if(!verifyCode(u,b.code))return fail(u,reply);
    sqlite.prepare('UPDATE local_users SET mfa_enabled=1 WHERE id=?').run(u.id);
    remove(u.id);resetFailures(u.id);
    login(userById(u.id)!,reply);return success;
  });
  app.post('/api/mfa/disable',(req,reply)=>{
    const u=requireUser(req),b=z.object({password}).strict().parse(req.body);
    if(locked(u,reply))return;
    if(!checkPassword(b.password,u.password_hash))return fail(u,reply);
    sqlite.prepare('UPDATE local_users SET mfa_enabled=0,mfa_secret=NULL,last_totp_step=-1 WHERE id=?').run(u.id);
    remove(u.id);resetFailures(u.id);login(userById(u.id)!,reply);return success;
  });
  return {requireUser,userByEmail};
}
