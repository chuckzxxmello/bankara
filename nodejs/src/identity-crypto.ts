import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const randomToken = () => randomBytes(32).toString('hex');
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + scryptSync(password, salt, 64, { N:32768, r:8, p:1, maxmem:64*1024*1024 }).toString('hex');
}
export function checkPassword(password: string, encoded: string) {
  const [salt, hash] = encoded.split(':');
  if (!salt || !hash || !/^[a-f0-9]{128}$/.test(hash)) return false;
  return timingSafeEqual(Buffer.from(hash,'hex'), scryptSync(password,salt,64,{ N:32768,r:8,p:1,maxmem:64*1024*1024 }));
}
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret() {
  return Array.from(randomBytes(32), x=>alphabet[x & 31]).join('');
}
function decodeBase32(secret:string) {
  let bits=0,value=0;
  const bytes:number[]=[];
  for(const c of secret) {
    const n=alphabet.indexOf(c);
    if(n<0) throw new Error('Invalid TOTP secret');
    value=(value<<5)|n;bits+=5;
    if(bits>=8){bits-=8;bytes.push((value>>bits)&255);}
  }
  return Buffer.from(bytes);
}
export function totpAt(secret:string,step:number) {
  const count=Buffer.alloc(8); count.writeBigUInt64BE(BigInt(step));
  const h=createHmac('sha1',decodeBase32(secret)).update(count).digest();
  const offset=h[h.length-1]&15;
  return String((h.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');
}
export function matchingStep(secret:string,code:string,last:number,now=Date.now()) {
  if(!/^\d{6}$/.test(code)) return null;
  const current=Math.floor(now/30000);
  for(const step of [current,current-1,current+1]) {
    if(step>last && step>=0 && timingSafeEqual(Buffer.from(code),Buffer.from(totpAt(secret,step)))) return step;
  }
  return null;
}
