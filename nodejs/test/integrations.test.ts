import { describe,it,expect } from 'vitest';
import { mkdtempSync,rmSync,readFileSync,readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import ExcelJS from 'exceljs';
import { makeServer } from '../src/server.js';
import { openDb } from '../src/db.js';
import { convertMinor,convertCurrency } from '../src/currency.js';
import { exportRows,previewRows,applyRows,writeWorkbook,readWorkbook } from '../src/spreadsheet.js';
import { ledger } from '../src/ledger.js';

describe('six-currency and spreadsheet integrity',()=>{
  it('rounds reference rates in integer minor units',()=>{
    expect(convertMinor(10000n,'USD','PHP','56.1234')).toBe(561234n);
    expect(convertMinor(100n,'USD','JPY','150.5')).toBe(151n);
    expect(convertMinor(-100n,'USD','JPY','150.5')).toBe(-151n);
    expect(convertMinor(100n,'JPY','GBP','0.005')).toBe(50n);
    expect(convertMinor(1n,'CHF','EUR','0.5')).toBe(1n);
    expect(()=>convertMinor(1n,'CHF','EUR','0')).toThrow();
  });
  it('caches exact provider rates and falls back offline',async()=>{
    const store=openDb(':memory:');
    try{
      const fetcher=async()=>new Response('{"base":"GBP","quote":"CHF","date":"2026-12-10","rate":1.1250}');
      const input={base:'GBP' as const,quote:'CHF' as const,amountMinor:'10000',refresh:true};
      const first=await convertCurrency(store,input,fetcher);expect(first.convertedMinor).toBe('11250');expect(first.rate).toBe('1.1250');
      const second=await convertCurrency(store,input,async()=>{throw Error('offline');});expect(second.stale).toBe(true);expect(second.convertedMinor).toBe('11250');
    }finally{store.sqlite.close();}
  });
  it('preserves six currencies and rejects stale, foreign, duplicate or missing spreadsheet rows',()=>{
    const store=openDb(':memory:');try{
      const service=ledger(store);
      for(const currency of ['PHP','USD','GBP','CHF','EUR','JPY'] as const)service.createAccount({name:currency,kind:'bank',currency,openingMinor:100,institution:''});
      const account=service.listAccounts().find(a=>a.currency==='GBP')!;
      service.createEntry({kind:'income',currency:'GBP',amountMinor:200,sourceId:null,destinationId:account.id,category:'Income',description:'Example',occurredOn:'2026-12-01',reference:''});
      const rows=exportRows(store);const accountRow=rows.find(r=>r[1]===account.id)!;accountRow[2]='Corrected GBP';
      const entry=rows.find(r=>r[0]==='journal')!;entry[8]='300';
      const p=previewRows(store,rows);expect(p.accountsEdited).toBe(1);expect(p.journalEdited).toBe(1);
      expect(()=>applyRows(store,rows,'0'.repeat(64),'correction')).toThrow();
      expect(service.listAccounts().find(a=>a.id===account.id)?.balanceMinor).toBe('300');
      expect(applyRows(store,rows,p.token,'correct source record')).toEqual({accounts:1,journal:1});
      expect(service.listAccounts().find(a=>a.id===account.id)?.balanceMinor).toBe('400');
      expect(()=>previewRows(store,rows)).toThrow();
      const fresh=exportRows(store);expect(()=>previewRows(store,fresh.filter(r=>r[1]!==account.id))).toThrow();
      const wrong=structuredClone(fresh);wrong[0][1]='another';expect(()=>previewRows(store,wrong)).toThrow();
      const dup=structuredClone(fresh);const copied=[...dup.find(r=>r[0]==='journal')!];copied[1]='';dup.push(copied);expect(()=>previewRows(store,dup)).toThrow();
      expect(store.sqlite.prepare("SELECT count(*) AS n FROM audit_events WHERE action='spreadsheet_update'").get()).toEqual({n:2});
    }finally{store.sqlite.close();}
  });
  it('upgrades a populated v2 file, makes a backup, and preserves row IDs',()=>{
    const folder=mkdtempSync(join(tmpdir(),'bankara-v3-')),file=join(folder,'fixture.sqlite');
    try{
      const old=new Database(file);
      try{
        old.pragma('foreign_keys=ON');
        old.exec(readFileSync(new URL('../migrations/001_foundation.sql',import.meta.url),'utf8'));
        old.exec(readFileSync(new URL('../migrations/002_identity_wallet.sql',import.meta.url),'utf8'));
        old.pragma('user_version=2');
        old.prepare('INSERT INTO accounts VALUES(?,?,?,?,?,?,?)').run('a','Old account','','cash','PHP',100,'2026-01-01');
        old.prepare('INSERT INTO journal VALUES(?,?,?,?,?,?,?,?,?,?,?)').run('j','income','PHP',200,null,'a','Income','Synthetic','2026-01-01','','2026-01-01');
      }finally{old.close();}
      const store=openDb(file);
      try{
        expect(store.sqlite.pragma('user_version',{simple:true})).toBe(3);
        expect(store.sqlite.pragma('foreign_key_check')).toEqual([]);
        expect(ledger(store).listAccounts()[0].balanceMinor).toBe('300');
        expect(ledger(store).listEntries()[0].id).toBe('j');
        expect(readdirSync(folder).filter(x=>x.startsWith('pre-v3-')).length).toBe(1);
      }finally{store.sqlite.close();}
    }finally{rmSync(folder,{recursive:true,force:true});}
  });
  it('round trips actual XLSX cells and guards against formulas',async()=>{
    const folder=mkdtempSync(join(tmpdir(),'bankara-xlsx-'));
    const store=openDb(join(folder,'fixture.sqlite'));
    try{
      ledger(store).createAccount({name:'Before',institution:'',kind:'bank',currency:'CHF',openingMinor:100});
      const {path}=await writeWorkbook(store,false);
      await expect(writeWorkbook(store,false)).rejects.toThrow();
      const book=new ExcelJS.Workbook();await book.xlsx.readFile(path);
      const sheet=book.getWorksheet('Bankara')!;sheet.getCell('C3').value='After';await book.xlsx.writeFile(path);
      const rows=await readWorkbook(store);const p=previewRows(store,rows);expect(p.accountsEdited).toBe(1);
      applyRows(store,rows,p.token,'correct account label');expect(ledger(store).listAccounts()[0].name).toBe('After');
      await writeWorkbook(store,true);const next=new ExcelJS.Workbook();await next.xlsx.readFile(path);
      next.getWorksheet('Bankara')!.getCell('G3').value={formula:'1+1',result:2};await next.xlsx.writeFile(path);
      expect(()=>previewRows(store,[])).toThrow();const formulaRows=await readWorkbook(store);expect(()=>previewRows(store,formulaRows)).toThrow();
    }finally{store.sqlite.close();rmSync(folder,{recursive:true,force:true});}
  });
  it('does not expose integration endpoints before login',async()=>{
    const store=openDb(':memory:'),app=makeServer(store);
    const headers={host:'127.0.0.1:5151','x-bankara-local':'1'};
    try{
      expect((await app.inject({method:'POST',url:'/api/spreadsheets/export',headers,payload:{source:'excel'}})).statusCode).toBe(401);
      expect((await app.inject({method:'POST',url:'/api/currency/convert',headers,payload:{base:'GBP',quote:'CHF',amountMinor:'100'}})).statusCode).toBe(401);
    }finally{await app.close();}
  });

});
