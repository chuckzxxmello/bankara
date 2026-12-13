import { describe,expect,it } from 'vitest';
import { openDb } from '../src/db.js';
import { ledger } from '../src/ledger.js';
import { allocationInput,previewAllocation,splitMinor } from '../src/allocation.js';

describe('allocation preview',()=>{
  it('distributes every minor unit deterministically',()=>{
    expect(splitMinor(10001n,[2000,2000,2000,3000,1000])).toEqual([2000n,2000n,2000n,3001n,1000n]);
    expect(splitMinor(1n,[5000,5000])).toEqual([1n,0n]);
    expect(splitMinor(0n,[10000])).toEqual([0n]);
    expect(()=>splitMinor(100n,[9999])).toThrow();
  });
  it('uses period journal amounts, excludes internal transfers and other currencies, and does not write entries',()=>{
    const store=openDb(':memory:');
    try{
      const l=ledger(store);
      const create=(name:string,currency:'PHP'|'USD')=>l.createAccount({name,currency,kind:'bank',institution:'',openingMinor:0});
      const a=create('A','PHP'),b=create('B','PHP'),c=create('C','USD');
      const base={currency:'PHP' as const,category:'Test',description:'Test',reference:'',occurredOn:'2026-12-01'};
      l.createEntry({...base,kind:'income',sourceId:null,destinationId:a.id,amountMinor:20000});
      l.createEntry({...base,kind:'expense',sourceId:a.id,destinationId:null,amountMinor:3000});
      l.createEntry({...base,kind:'transfer',sourceId:a.id,destinationId:b.id,amountMinor:2000});
      l.createEntry({...base,currency:'USD',kind:'income',sourceId:null,destinationId:c.id,amountMinor:90000});
      l.createEntry({...base,occurredOn:'2026-11-01',kind:'income',sourceId:null,destinationId:a.id,amountMinor:999});
      const input={currency:'PHP' as const,from:'2026-12-01',to:'2026-12-31',additionalDeductionsMinor:'1000',outstandingMinor:'2000',reservesMinor:'4000',categories:[{name:'A',basisPoints:6000},{name:'B',basisPoints:4000}]};
      const result=previewAllocation(store,input);
      expect(result.incomeMinor).toBe('20000');expect(result.expenseMinor).toBe('3000');expect(result.previewBaseMinor).toBe('10000');
      expect(result.categories.map(x=>x.proposedMinor)).toEqual(['6000','4000']);
      expect(previewAllocation(store,{...input,reservesMinor:'99999'}).previewBaseMinor).toBe('0');
      expect(allocationInput.safeParse({...input,categories:[{name:'A',basisPoints:9999}]}).success).toBe(false);
      expect(l.listEntries()).toHaveLength(5);
    }finally{store.sqlite.close();}
  });
});
