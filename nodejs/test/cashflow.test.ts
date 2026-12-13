import { describe,it,expect } from 'vitest';
import { openDb } from '../src/db.js';
import { ledger } from '../src/ledger.js';
import { monthlyCashFlow } from '../src/cashflow.js';

describe('monthly recorded cash flow',()=>{
  it('separates currencies, excludes transfers and future dates, fills missing months',()=>{
    const store=openDb(':memory:');
    try{
      const l=ledger(store);
      const make=(name:string,currency:'PHP'|'USD')=>l.createAccount({name,currency,kind:'cash',institution:'',openingMinor:500});
      const a=make('A','PHP'),b=make('B','PHP'),c=make('C','USD');
      const common={currency:'PHP' as const,category:'Test',description:'Test',reference:'',occurredOn:'2026-12-01'};
      l.createEntry({...common,kind:'income',sourceId:null,destinationId:a.id,amountMinor:1001});
      l.createEntry({...common,kind:'expense',sourceId:a.id,destinationId:null,amountMinor:222});
      l.createEntry({...common,kind:'transfer',sourceId:a.id,destinationId:b.id,amountMinor:100});
      l.createEntry({...common,currency:'USD',kind:'income',sourceId:null,destinationId:c.id,amountMinor:999});
      l.createEntry({...common,occurredOn:'2026-12-20',kind:'income',sourceId:null,destinationId:a.id,amountMinor:999});
      const result=monthlyCashFlow(store,{currency:'PHP',to:'2026-12-13'});
      expect(result.months).toHaveLength(12);
      expect(result.months[0]).toEqual({month:'2026-01',incomeMinor:'0',expenseMinor:'0',netMinor:'0',count:0});
      expect(result.months[11]).toEqual({month:'2026-12',incomeMinor:'1001',expenseMinor:'222',netMinor:'779',count:2});
    }finally{store.sqlite.close();}
  });
});
