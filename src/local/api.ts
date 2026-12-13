import { apiFetch } from '../apiFetch';
export const currencies = ['PHP','USD','GBP','CHF','EUR','JPY'] as const;
export type Currency = typeof currencies[number];
export const currencySymbols: Record<Currency,string> = {PHP:'₱',USD:'$',GBP:'£',CHF:'CHF',EUR:'€',JPY:'¥'};
export type AccountKind = 'bank'|'digital_bank'|'wallet'|'cash'|'savings'|'investment'|'other';
export type EntryKind = 'income'|'expense'|'transfer';
export type Account = { id:string; name:string; institution:string; kind:AccountKind; currency:Currency; openingMinor:number; balanceMinor:string };
export type Entry = { id:string; kind:EntryKind; currency:Currency; amountMinor:number; sourceId:string|null; destinationId:string|null; category:string; description:string; occurredOn:string; reference:string };
export type Summary = { currency:Currency; balanceMinor:string; incomeMinor:string; expenseMinor:string; netFlowMinor:string };

export async function request<T>(path: string, body?: object): Promise<T> {
  const res = await apiFetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-bankara-local':'1', ...(body ? {'Content-Type':'application/json'} : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || 'Request failed (' + res.status + ')');
  }
  return res.json() as Promise<T>;
}
const decimals = (code:Currency) => code === 'JPY' ? 0 : 2;

export function parseAmount(input:string, code:Currency):number {
  const scale = decimals(code);
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(input.trim());
  if (!match || (match[3]?.length ?? 0) > scale) throw new Error('Enter a valid ' + code + ' amount with at most ' + scale + ' decimal places.');
  const units = BigInt(match[2]) * 10n ** BigInt(scale) + BigInt((match[3] || '').padEnd(scale,'0') || '0');
  const signed = match[1] ? -units : units;
  if (signed < -1000000000000n || signed > 1000000000000n) throw new Error('Amount exceeds the supported record limit.');
  return Number(signed);
}

export function money(value:string|number, code:Currency):string {
  const amount = BigInt(value);
  const scale = decimals(code);
  const abs = amount < 0n ? -amount : amount;
  const factor = 10n ** BigInt(scale);
  return (amount < 0n ? '-' : '') + currencySymbols[code] + (code === 'CHF' ? ' ' : '') + (abs / factor).toLocaleString('en-US') + (scale ? '.' + (abs % factor).toString().padStart(scale, '0') : '');
}
