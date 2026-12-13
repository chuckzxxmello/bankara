import { z } from 'zod';
import type { Store } from './db.js';

export const cashFlowInput = z.object({currency:z.enum(['PHP','USD','GBP','CHF','EUR','JPY']),to:z.string().date()}).strict();
export function monthlyCashFlow({sqlite}:Store,input:z.infer<typeof cashFlowInput>){
  const {currency,to}=cashFlowInput.parse(input);
  const end=new Date(to+'T00:00:00Z');
  const months=Array.from({length:12},(_,i)=>{
    const d=new Date(end);d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-11+i);
    return {month:d.toISOString().slice(0,7),income:0n,expense:0n,count:0};
  });
  const lookup=new Map(months.map(m=>[m.month,m]));
  const from=months[0].month+'-01';
  const rows=sqlite.prepare("SELECT occurred_on,kind,amount_minor FROM journal WHERE currency=? AND occurred_on BETWEEN ? AND ? AND kind IN ('income','expense')").all(currency,from,to) as {occurred_on:string;kind:string;amount_minor:number}[];
  for(const row of rows){const m=lookup.get(row.occurred_on.slice(0,7));if(!m)continue;if(row.kind==='income')m.income+=BigInt(row.amount_minor);else m.expense+=BigInt(row.amount_minor);m.count++;}
  return {currency,from,to,months:months.map(m=>({month:m.month,incomeMinor:m.income.toString(),expenseMinor:m.expense.toString(),netMinor:(m.income-m.expense).toString(),count:m.count}))};
}
