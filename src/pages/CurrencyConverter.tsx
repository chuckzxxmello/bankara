import { useState, type FormEvent } from 'react';
import { Button, Tile, TextInput, Select, SelectItem, InlineNotification } from '@carbon/react';
import { apiFetch } from '../apiFetch';
import { currencies, money, parseAmount, currencySymbols, type Currency } from '../local/api';
type Quote={base:Currency;quote:Currency;inputMinor:string;convertedMinor:string;rate:string;rateDate:string|null;fetchedAt:string|null;source:string;cached:boolean;stale:boolean};
export function CurrencyConverter(){
  const [base,setBase]=useState<Currency>('PHP'),[quote,setQuote]=useState<Currency>('USD'),[input,setInput]=useState('1'),[result,setResult]=useState<Quote|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function calculate(e:FormEvent){e.preventDefault();setBusy(true);setError('');setResult(null);try{
    const amountMinor=String(parseAmount(input,base));
    const r=await apiFetch('/api/currency/convert',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({base,quote,amountMinor,refresh:true})});const data=await r.json();if(!r.ok)throw Error(data.error||'Conversion unavailable');setResult(data as Quote);
  }catch(e){setError(e instanceof Error?e.message:'Conversion unavailable');}finally{setBusy(false);}}
  return <Tile className="fd-panel"><h2>Currency converter</h2><form onSubmit={calculate} className="fd-plan"><div className="fd-fx-grid">
    <TextInput id="fx-amount" labelText="Amount" value={input} disabled={busy} onChange={e=>{setInput(e.target.value);setResult(null);}}/>
    <Select id="fx-base" labelText="From" value={base} disabled={busy} onChange={e=>{setBase(e.target.value as Currency);setResult(null);}}>{currencies.map(c=><SelectItem key={c} value={c} text={currencySymbols[c]+' '+c}/>)}</Select>
    <Select id="fx-quote" labelText="To" value={quote} disabled={busy} onChange={e=>{setQuote(e.target.value as Currency);setResult(null);}}>{currencies.map(c=><SelectItem key={c} value={c} text={currencySymbols[c]+' '+c}/>)}</Select>
    <Button type="submit" disabled={busy}>{busy?'Loading…':'Convert'}</Button></div></form>
    {result&&<div><h3>{money(result.inputMinor,result.base)} = {money(result.convertedMinor,result.quote)}</h3><p>1 {result.base} = {result.rate} {result.quote} · {result.source}{result.rateDate?' · '+result.rateDate:''}{result.stale?' · Cached fallback':result.cached?' · Cached':''}</p></div>}
    {error&&<InlineNotification kind="error" title="Conversion unavailable" subtitle={error} hideCloseButton/>}</Tile>;
}
