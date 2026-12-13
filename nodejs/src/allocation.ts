import { z } from 'zod';
import type { Store } from './db.js';

const currency = z.enum(['PHP','USD','GBP','CHF','EUR','JPY']);
const unsignedMinor = z.string().regex(/^(0|[1-9]\d{0,17})$/);
export const allocationInput = z.object({
  currency,
  from: z.string().date(),
  to: z.string().date(),
  additionalDeductionsMinor: unsignedMinor,
  outstandingMinor: unsignedMinor,
  reservesMinor: unsignedMinor,
  categories: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    basisPoints: z.number().int().min(0).max(10000),
  }).strict()).min(1).max(20),
}).strict().superRefine((v, ctx) => {
  if (v.from > v.to) ctx.addIssue({code:'custom',path:['to'],message:'End date must not precede start date'});
  if (v.categories.reduce((s,c)=>s+c.basisPoints,0)!==10000) ctx.addIssue({code:'custom',path:['categories'],message:'Allocation percentages must total 100%'});
  if (new Set(v.categories.map(c=>c.name.toLowerCase())).size!==v.categories.length) ctx.addIssue({code:'custom',path:['categories'],message:'Category names must be unique'});
});
export type AllocationInput = z.infer<typeof allocationInput>;

// Largest remainder distribution: exact minor units; stable tie-break by input order.
export function splitMinor(amount: bigint, weights: number[]) {
  if (amount < 0n || !weights.length || weights.some(w=>!Number.isInteger(w)||w<0||w>10000) || weights.reduce((s,w)=>s+w,0)!==10000) throw new Error('Invalid allocation');
  const parts = weights.map((w,i)=>({i,units:amount*BigInt(w)/10000n,remainder:amount*BigInt(w)%10000n}));
  let left = amount-parts.reduce((s,p)=>s+p.units,0n);
  const ranked = [...parts].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1);
  for (const p of ranked) { if (left===0n) break; p.units++; left--; }
  return parts.map(p=>p.units);
}

export function previewAllocation({sqlite}: Store, input: AllocationInput) {
  const v = allocationInput.parse(input);
  return sqlite.transaction(()=>{
    // Reading rows as integers, then summing in BigInt, avoids floating-point aggregation.
    const movements = sqlite.prepare('SELECT kind,amount_minor FROM journal WHERE currency=? AND occurred_on>=? AND occurred_on<=?').all(v.currency,v.from,v.to) as {kind:string;amount_minor:number}[];
    let income=0n, expense=0n;
    for(const row of movements){if(row.kind==='income')income+=BigInt(row.amount_minor);if(row.kind==='expense')expense+=BigInt(row.amount_minor);}
    const deductions=BigInt(v.additionalDeductionsMinor), outstanding=BigInt(v.outstandingMinor), reserves=BigInt(v.reservesMinor);
    const remainder=income-expense-deductions-outstanding-reserves;
    const previewBase=remainder>0n?remainder:0n;
    const shares=splitMinor(previewBase,v.categories.map(c=>c.basisPoints));
    return {currency:v.currency,from:v.from,to:v.to, incomeMinor:income.toString(),expenseMinor:expense.toString(), netFlowMinor:(income-expense).toString(),additionalDeductionsMinor:deductions.toString(),outstandingMinor:outstanding.toString(),reservesMinor:reserves.toString(),remainingMinor:remainder.toString(),previewBaseMinor:previewBase.toString(),categories:v.categories.map((c,i)=>({...c,proposedMinor:shares[i].toString()})),status:'preview' as const};
  })();
}
