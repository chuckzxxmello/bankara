import { readFileSync } from 'node:fs';
import { createSign } from 'node:crypto';
import { z } from 'zod';
import { SyncError, exportRows, header } from './spreadsheet.js';
import type { Store } from './db.js';

// Opt-in service account. Only the dedicated spreadsheet explicitly shared with it is used.
function config(){
  const path=process.env.BANKARA_GOOGLE_KEY_FILE,id=process.env.BANKARA_GOOGLE_SHEET_ID;
  if(!path||!id||!/^[-_a-zA-Z0-9]{15,150}$/.test(id))throw new SyncError('Google Sheets is not configured. Set BANKARA_GOOGLE_KEY_FILE and BANKARA_GOOGLE_SHEET_ID before starting Bankara.');
  try{const key=z.object({client_email:z.string().email(),private_key:z.string().min(100)}).parse(JSON.parse(readFileSync(path,'utf8')));return {id,key};}catch{throw new SyncError('Unable to read the local Google service-account key');}
}
const encode=(v:object)=>Buffer.from(JSON.stringify(v)).toString('base64url');
async function accessToken(key:{client_email:string;private_key:string}){
  const now=Math.floor(Date.now()/1000),aud='https://oauth2.googleapis.com/token';
  const payload=encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:key.client_email,scope:'https://www.googleapis.com/auth/spreadsheets',aud,iat:now,exp:now+3600});
  const sign=createSign('RSA-SHA256');sign.update(payload);const jwt=payload+'.'+sign.sign(key.private_key,'base64url');
  const r=await fetch(aud,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt}),signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!r.ok)throw new SyncError('Google authorization failed. Check the service account and Sheets API.');
  return z.object({access_token:z.string()}).parse(await r.json()).access_token;
}
async function client(){const {id,key}=config(),token=await accessToken(key);return async (method:string,query:string,body?:object)=>{
  const url='https://sheets.googleapis.com/v4/spreadsheets/'+id+'/values/'+encodeURIComponent('Bankara!A1:O2002')+query;
  const r=await fetch(url,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000),redirect:'error'});
  if(!r.ok)throw new SyncError('Google Sheets request failed. Check sharing, tab name Bankara and grid size.');
  return r.json() as Promise<unknown>;
};}
const values=z.object({values:z.array(z.array(z.unknown())).optional()});
export async function readGoogle(){const req=await client();return values.parse(await req('GET','?valueRenderOption=FORMULA')).values??[];}
export async function writeGoogle(store:Store,replace:boolean){
  const req=await client();const existing=values.parse(await req('GET','?valueRenderOption=FORMULA')).values??[];
  if(existing.some(row=>row.some(v=>v!==''&&v!==null))&&!replace)throw new SyncError('Google tab contains data. Preview and apply edits first, or explicitly replace it.');
  const rows=exportRows(store);const length=Math.max(rows.length,existing.length);
  const padded=Array.from({length},(_,i)=>Array.from({length:header.length},(_,j)=>rows[i]?.[j]??''));
  // RAW prevents formulas, date coercion and loss of identifier precision.
  await req('PUT','?valueInputOption=RAW',{majorDimension:'ROWS',values:padded});return {rows:rows.length-2};
}
