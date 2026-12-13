import { z } from 'zod';
import type { Store } from './db.js';

export const codes = ['PHP','USD','GBP','CHF','EUR','JPY'] as const;
export const currencyCode = z.enum(codes);
export type Code = typeof codes[number];
const scale=(c:Code)=>c==='JPY'?1n:100n;
// Parse the provider's original decimal lexeme, never a binary floating-point rate.
export function convertMinor(amount:bigint,base:Code,quote:Code,rate:string):bigint {
  const m=/^(\d{1,15})(?:\.(\d{1,18}))?$/.exec(rate);
  if(!m)throw new Error('Unsupported exchange rate precision');
  const frac=m[2]||'', numerator=BigInt(m[1]+frac), denominator=10n**BigInt(frac.length);
  if(numerator<=0n)throw new Error('Invalid exchange rate');
  const abs=amount<0n?-amount:amount;
  const top=abs*numerator*scale(quote),bottom=denominator*scale(base);
  const rounded=(top*2n+bottom)/(2n*bottom); // half away from zero
  return amount<0n?-rounded:rounded;
}
export const fxInput=z.object({base:currencyCode,quote:currencyCode,amountMinor:z.string().regex(/^-?(0|[1-9]\d{0,17})$/),refresh:z.boolean().default(false)}).strict();
type Rate={rate:string;rate_date:string;fetched_at:string};
export async function convertCurrency({sqlite}:Store, input:z.infer<typeof fxInput>, fetcher:typeof fetch=fetch){
  const v=fxInput.parse(input);
  if(v.base===v.quote)return {base:v.base,quote:v.quote,inputMinor:v.amountMinor,convertedMinor:v.amountMinor,rate:'1',rateDate:null,fetchedAt:null,source:'identity',cached:false,stale:false};
  const get=()=>sqlite.prepare('SELECT rate,rate_date,fetched_at FROM fx_rates WHERE base=? AND quote=?').get(v.base,v.quote) as Rate|undefined;
  let row=get(),cached=true,stale=false;
  if(v.refresh||!row||Date.now()-Date.parse(row.fetched_at)>3600000){
    try{
      const res=await fetcher('https://api.frankfurter.dev/v2/rate/'+v.base+'/'+v.quote,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'},redirect:'error'});
      if(!res.ok)throw new Error('Rate service unavailable');
      const text=await res.text();
      if(text.length>20000)throw new Error('Unexpected rate response');
      const data=z.object({base:currencyCode,quote:currencyCode,date:z.string().date(),rate:z.number().positive()}).parse(JSON.parse(text));
      if(data.base!==v.base||data.quote!==v.quote)throw new Error('Unexpected rate pair');
      const raw=/"rate"\s*:\s*(\d+(?:\.\d+)?)(?=\s*[,}])/.exec(text)?.[1];
      if(!raw)throw new Error('Unsupported provider rate format');
      convertMinor(1n,v.base,v.quote,raw);
      const fetched_at=new Date().toISOString();
      sqlite.prepare('INSERT INTO fx_rates VALUES(?,?,?,?,?) ON CONFLICT(base,quote) DO UPDATE SET rate=excluded.rate,rate_date=excluded.rate_date,fetched_at=excluded.fetched_at').run(v.base,v.quote,raw,data.date,fetched_at);
      row={rate:raw,rate_date:data.date,fetched_at};cached=false;
    }catch{if(!row)throw new Error('No reference rate available. Connect to the internet and retry.');stale=true;}
  }
  if(!row)throw new Error('No reference rate available');
  return {base:v.base,quote:v.quote,inputMinor:v.amountMinor,convertedMinor:convertMinor(BigInt(v.amountMinor),v.base,v.quote,row.rate).toString(),rate:row.rate,rateDate:row.rate_date,fetchedAt:row.fetched_at,source:'Frankfurter',cached,stale};
}
