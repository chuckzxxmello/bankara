import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { identity } from './identity.js';
import type { Store } from './db.js';
import { convertCurrency, fxInput } from './currency.js';
import { writeWorkbook, readWorkbook, previewRows, applyRows, SyncError } from './spreadsheet.js';
import { readGoogle, writeGoogle } from './google-sheets.js';
export function integrations(app:FastifyInstance,store:Store,auth:ReturnType<typeof identity>){
  app.post('/api/currency/convert',async(req,reply)=>{auth.requireUser(req,true);const v=fxInput.parse(req.body);try{return await convertCurrency(store,v);}catch{return reply.code(503).send({error:'Reference exchange rate unavailable. Try again when connected.'});}});
  const common={source:z.enum(['excel','google']),consent:z.boolean().default(false)};
  const guard=(source:string,consent:boolean)=>{if(source==='google'&&!consent)throw new SyncError('Explicit consent is required for Google Sheets access');};
  const read=(source:string)=>source==='excel'?readWorkbook(store):readGoogle();
  app.post('/api/spreadsheets/export',async(req,reply)=>{auth.requireUser(req,true);const v=z.object({...common,replace:z.boolean().default(false)}).strict().parse(req.body);try{guard(v.source,v.consent);return await (v.source==='excel'?writeWorkbook(store,v.replace):writeGoogle(store,v.replace));}catch(e){return reply.code(400).send({error:e instanceof SyncError?e.message:'Spreadsheet export failed; close Excel and check configuration.'});}});
  app.post('/api/spreadsheets/preview',async(req,reply)=>{auth.requireUser(req,true);const v=z.object(common).strict().parse(req.body);try{guard(v.source,v.consent);return previewRows(store,await read(v.source));}catch(e){return reply.code(400).send({error:e instanceof SyncError?e.message:'Unable to read spreadsheet.'});}});
  app.post('/api/spreadsheets/apply',async(req,reply)=>{auth.requireUser(req,true);const v=z.object({...common,token:z.string().regex(/^[a-f0-9]{64}$/),reason:z.string().trim().min(1).max(500)}).strict().parse(req.body);try{guard(v.source,v.consent);const rows=await read(v.source);auth.requireUser(req,true);return applyRows(store,rows,v.token,v.reason);}catch(e){return reply.code(400).send({error:e instanceof SyncError?e.message:'Spreadsheet changes rejected; no partial changes committed.'});}});
}
