import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, existsSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { accountInput, entryInput } from './validation.js';
import { ledger } from './ledger.js';
import type { Store } from './db.js';

// An editable snapshot, not a second database. All amounts use integer minor units.
export const header=['record','id','name','institution','accountKind','currency','openingMinor','entryKind','amountMinor','sourceId','destinationId','category','description','occurredOn','reference'];
const limit=2000;
type A=z.infer<typeof accountInput>; type E=z.infer<typeof entryInput>;
type Account=A & {id:string};type Entry=E & {id:string};
export class SyncError extends Error{}
const hash=(s:unknown)=>createHash('sha256').update(JSON.stringify(s)).digest('hex');
const str=(v:unknown)=>v===null||v===undefined?'':String(v);
const cell=(v:unknown):string=>{
  if(v===null||v===undefined)return '';
  if(typeof v==='string'){if(v.startsWith('='))throw new SyncError('Formulas are not accepted. Use plain values.');return v;}
  if(typeof v==='number'&&Number.isSafeInteger(v))return String(v);
  throw new SyncError('Cells must be plain text or exact integers; use YYYY-MM-DD as text.');
};
const integer=(v:string)=>{if(!/^-?(0|[1-9]\d{0,12})$/.test(v)||!Number.isSafeInteger(Number(v)))throw new SyncError('Invalid minor-unit integer');return Number(v);};
function snapshot({sqlite}:Store){
  const id=(sqlite.prepare('SELECT id FROM spreadsheet_identity').get() as {id:string}).id;
  const accounts=sqlite.prepare('SELECT id,name,institution,kind,currency,opening_minor AS openingMinor FROM accounts ORDER BY id').all() as Account[];
  const journal=sqlite.prepare('SELECT id,kind,currency,amount_minor AS amountMinor,source_id AS sourceId,destination_id AS destinationId,category,description,occurred_on AS occurredOn,reference FROM journal ORDER BY id').all() as Entry[];
  return {id,accounts,journal,revision:hash([id,accounts,journal])};
}
export function exportRows(store:Store):string[][]{
  return store.sqlite.transaction(()=>{
    const s=snapshot(store);
    if(s.accounts.length+s.journal.length>limit)throw new SyncError('Snapshot exceeds 2,000 records; use the application journal.');
    return [['BANKARA_SYNC_V1',s.id,s.revision],header,...s.accounts.map(a=>['account',a.id,a.name,a.institution,a.kind,a.currency,str(a.openingMinor),'','','','','','','','']),...s.journal.map(e=>['journal',e.id,'','','',e.currency,'',e.kind,str(e.amountMinor),str(e.sourceId),str(e.destinationId),e.category,e.description,e.occurredOn,e.reference])];
  })();
}
function plan(store:Store, raw:unknown[][]){
  if(raw.length<2||raw.length>limit+2)throw new SyncError('Invalid spreadsheet size');
  const rows=raw.map(r=>{if(r.length>header.length)throw new SyncError('Unexpected extra columns');return r.map(cell);});
  const s=snapshot(store);
  if(rows[0][0]!=='BANKARA_SYNC_V1'||rows[0][1]!==s.id||rows[0][2]!==s.revision)throw new SyncError('Spreadsheet is stale or belongs to another database. Export a fresh snapshot.');
  if(header.some((h,i)=>rows[1][i]!==h))throw new SyncError('Spreadsheet headers were changed');
  const accountMap=new Map(s.accounts.map(a=>[a.id,a])), entryMap=new Map(s.journal.map(e=>[e.id,e]));
  const seen=new Set<string>();
  const accounts:{id:string;before?:Account;after:A}[]=[], entries:{id:string;before?:Entry;after:E}[]=[];
  for(const [i,row] of rows.slice(2).entries()){
    const r=Array.from({length:header.length},(_,k)=>row[k]||'');
    if(r.every(x=>!x))continue;
    try{
      const id=r[1];if(id){if(seen.has(id))throw new SyncError('Duplicate record ID');seen.add(id);}
      if(r[0]==='account'){
        if(r.slice(7).some(Boolean))throw new SyncError('Unexpected journal fields on an account row');
        const after=accountInput.parse({name:r[2],institution:r[3],kind:r[4],currency:r[5],openingMinor:integer(r[6])});
        const before=id?accountMap.get(id):undefined;
        if(id&&!before)throw new SyncError('Unknown account ID');
        if(before&&before.currency!==after.currency)throw new SyncError('Existing account currency cannot change');
        if(!before||hash([before.name,before.institution,before.kind,before.currency,before.openingMinor])!==hash([after.name,after.institution,after.kind,after.currency,after.openingMinor]))accounts.push({id,before,after});
      }else if(r[0]==='journal'){
        if([r[2],r[3],r[4],r[6]].some(Boolean))throw new SyncError('Unexpected account fields on a journal row');
        const after=entryInput.parse({kind:r[7],currency:r[5],amountMinor:integer(r[8]),sourceId:r[9]||null,destinationId:r[10]||null,category:r[11],description:r[12],occurredOn:r[13],reference:r[14]});
        const before=id?entryMap.get(id):undefined;
        if(id&&!before)throw new SyncError('Unknown journal ID');
        for(const ref of [after.sourceId,after.destinationId])if(ref&&accountMap.get(ref)?.currency!==after.currency)throw new SyncError('Account ID missing or currency mismatch; export new accounts before using their IDs');
        const fields=(e:E)=>[e.kind,e.currency,e.amountMinor,e.sourceId,e.destinationId,e.category,e.description,e.occurredOn,e.reference];
        if(!before||hash(fields(before))!==hash(fields(after)))entries.push({id,before,after});
      }else throw new SyncError('Record must be account or journal');
    }catch(e){throw new SyncError('Row '+(i+3)+': '+(e instanceof SyncError?e.message:'Invalid fields'));}
  }
  for(const id of [...accountMap.keys(),...entryMap.keys()])if(!seen.has(id))throw new SyncError('An existing row is missing. Deletion is not supported.');
  // Reject identical new account rows; distinct existing accounts may legitimately share a label.
  const accountKey=(a:A)=>hash([a.name,a.institution,a.kind,a.currency,a.openingMinor]);
  const existingAccountKeys=new Set(s.accounts.map(accountKey)),newAccountKeys=new Set<string>();
  for(const a of accounts.filter(x=>!x.before)){const k=accountKey(a.after);if(existingAccountKeys.has(k)||newAccountKeys.has(k))throw new SyncError('Potential duplicate new account');newAccountKeys.add(k);}
  // Reject duplicate blank-ID journal rows and exact duplicate financial movements.
  const finalEntries=[...s.journal.filter(e=>!entries.some(x=>x.id===e.id)),...entries.map(e=>e.after)];
  const key=(e:E)=>hash([e.kind,e.currency,e.amountMinor,e.sourceId,e.destinationId,e.occurredOn,e.category,e.description,e.reference]);
  const oldCounts=new Map<string,number>();for(const e of s.journal)oldCounts.set(key(e),(oldCounts.get(key(e))||0)+1);
  const counts=new Map<string,number>();for(const e of finalEntries){const k=key(e),n=(counts.get(k)||0)+1;counts.set(k,n);if(n>1&&n>(oldCounts.get(k)||0))throw new SyncError('Potential duplicate journal movement. Use the application to review it.');}
  return {accounts,entries,token:hash([s.revision,rows]),revision:s.revision};
}
export function previewRows(store:Store,rows:unknown[][]){
  return store.sqlite.transaction(()=>{
    const p=plan(store,rows);
    return {token:p.token,accountsAdded:p.accounts.filter(x=>!x.before).length,accountsEdited:p.accounts.filter(x=>x.before).length,journalAdded:p.entries.filter(x=>!x.before).length,journalEdited:p.entries.filter(x=>x.before).length};
  })();
}
export function applyRows(store:Store,rows:unknown[][],token:string,reason:string){
  if(!reason.trim()||reason.length>500)throw new SyncError('Enter a correction/import reason (1–500 characters)');
  const {sqlite}=store;
  return sqlite.transaction(()=>{
    const p=plan(store,rows);
    if(p.token!==token)throw new SyncError('Spreadsheet changed after preview. Preview it again.');
    const service=ledger(store),now=new Date().toISOString();
    const audit=(entity:string,id:string,before:unknown,after:unknown)=>sqlite.prepare('INSERT INTO audit_events(id,entity,entity_id,action,new_value,created_at) VALUES(?,?,?,?,?,?)').run(randomUUID(),entity,id,'spreadsheet_update',JSON.stringify({before,after,reason}),now);
    for(const x of p.accounts){if(!x.before){const row=service.createAccount(x.after);audit('account',row.id,null,x.after);continue;}const a=x.after;sqlite.prepare('UPDATE accounts SET name=?,institution=?,kind=?,opening_minor=? WHERE id=?').run(a.name,a.institution,a.kind,a.openingMinor,x.id);audit('account',x.id,x.before,a);}
    for(const x of p.entries){if(!x.before){const row=service.createEntry(x.after);audit('journal',row.id,null,x.after);continue;}const e=x.after;sqlite.prepare('UPDATE journal SET kind=?,currency=?,amount_minor=?,source_id=?,destination_id=?,category=?,description=?,occurred_on=?,reference=? WHERE id=?').run(e.kind,e.currency,e.amountMinor,e.sourceId,e.destinationId,e.category,e.description,e.occurredOn,e.reference,x.id);audit('journal',x.id,x.before,e);}
    return {accounts:p.accounts.length,journal:p.entries.length};
  }).immediate();
}
function workbookPath(store:Store){const name=store.sqlite.name;if(name===':memory:')throw new SyncError('Workbook files require a persistent database');return join(dirname(name),'bankara-edit.xlsx');}
export async function writeWorkbook(store:Store,replace:boolean){
  const target=workbookPath(store);
  if(existsSync(target)&&!replace)throw new SyncError('Workbook already exists. Import pending edits first or explicitly replace it.');
  const book=new ExcelJS.Workbook(),sheet=book.addWorksheet('Bankara');
  for(const row of exportRows(store))sheet.addRow(row);
  sheet.getRow(2).font={bold:true};sheet.views=[{state:'frozen',ySplit:2}];sheet.columns.forEach(c=>{c.width=23;c.numFmt='@';});
  mkdirSync(dirname(target),{recursive:true});const temp=target+'.'+randomUUID()+'.tmp';
  try{await book.xlsx.writeFile(temp);renameSync(temp,target);}finally{rmSync(temp,{force:true});}
  return {path:target};
}
export async function readWorkbook(store:Store){
  const target=workbookPath(store);if(!existsSync(target))throw new SyncError('Export a workbook first');
  if(statSync(target).size>4*1024*1024)throw new SyncError('Workbook exceeds 4 MB');
  const book=new ExcelJS.Workbook();await book.xlsx.readFile(target);
  const sheet=book.getWorksheet('Bankara');if(!sheet||sheet.rowCount>limit+2||sheet.columnCount>header.length)throw new SyncError('Invalid Bankara worksheet dimensions');
  const rows:unknown[][]=[];for(let i=1;i<=sheet.rowCount;i++){const row=sheet.getRow(i);rows.push(header.map((_,j)=>row.getCell(j+1).value));}return rows;
}
