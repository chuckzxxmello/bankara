import { useEffect, useState, type FormEvent } from 'react';
import { Button, Tile, TextInput, InlineNotification, Table, TableHead, TableRow, TableHeader, TableBody, TableCell } from '@carbon/react';
import { Link } from 'react-router-dom';
import { Renew } from '@carbon/icons-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../apiFetch';
import { money, parseAmount, type Currency, type Summary } from '../local/api';
import { AllocationStrip, CashFlowTrend } from './FinancialCharts';
import { useReportingCurrency, useToday } from '../local/reporting';
import { CurrencyConverter } from './CurrencyConverter';
import './FinancialDashboard.css';

type Category = { id: number; name: string; percent: string };
type Preview = { currency: Currency; from: string; to: string; incomeMinor: string; expenseMinor: string; netFlowMinor: string; additionalDeductionsMinor: string; outstandingMinor: string; reservesMinor: string; remainingMinor: string; previewBaseMinor: string; categories: { name: string; basisPoints: number; proposedMinor: string }[]; status: 'preview' };
const defaultCategories = ['Cash reserves', 'Emergency savings', 'General savings', 'Long-term savings', 'Investment capital', 'Foreign currency holdings'];
const dateText = (d: Date) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
function points(value: string) {
  const m = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!m) return null;
  const n = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0'));
  return n <= 10000 ? n : null;
}
const percentText = (n: number) => (n / 100).toFixed(2) + '%';
export function FinancialDashboard() {
  const { email, is_owner } = useAuth();
  const { currency } = useReportingCurrency(email ?? '');
  const today = useToday();
  const [summary, setSummary] = useState<Summary[]>([]), [summaryError, setSummaryError] = useState(''), [loading, setLoading] = useState(true), [refresh, setRefresh] = useState(0);
  const [from, setFrom] = useState(() => dateText(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => dateText(new Date()));
  const [deductions, setDeductions] = useState('0'), [obligations, setObligations] = useState('0'), [reserves, setReserves] = useState('0');
  const [categories, setCategories] = useState<Category[]>(() => { const bankaraSampleShares: Record<string, string> = { 'Cash reserves': '20', 'Emergency savings': '20', 'General savings': '20', 'Long-term savings': '0', 'Investment capital': '30', 'Foreign currency holdings': '10' }; return defaultCategories.map((name, id) => ({ id, name, percent: import.meta.env.VITE_BANKARA_SAMPLE_DATA === '1' ? (bankaraSampleShares[name] ?? '0') : '' })); });
  const [nextId, setNextId] = useState(defaultCategories.length);
  const [preview, setPreview] = useState<Preview | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!is_owner) return;
    const abort = new AbortController(); setLoading(true); setSummaryError('');
    apiFetch('/api/summary', { signal: abort.signal }).then(async res => { if (!res.ok) throw new Error('Unable to load financial summary.'); return res.json() as Promise<Summary[]>; }).then(data => { if (!abort.signal.aborted) setSummary(data); }).catch(err => { if (!abort.signal.aborted) { setSummary([]); setSummaryError(err instanceof Error ? err.message : 'Unable to load financial summary.'); } }).finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [is_owner, refresh]);
  useEffect(() => { setPreview(null); setError(''); setDeductions('0'); setObligations('0'); setReserves('0'); }, [currency]);
  const total = categories.reduce((s, c) => s + (points(c.percent) ?? 0), 0);
  const valid = categories.every(c => c.name.trim() && points(c.percent) !== null) && total === 10000;
  const selected = summary.find(s => s.currency === currency);
  function invalidate() { setPreview(null); setError(''); }
  function edit(id: number, key: 'name' | 'percent', value: string) { invalidate(); setCategories(rows => rows.map(c => c.id === id ? { ...c, [key]: value } : c)); }
  async function calculate(e: FormEvent) {
    e.preventDefault(); invalidate(); setBusy(true);
    try {
      if (!valid) throw new Error('Enter a percentage for every category and make the total exactly 100%.');
      const minor = (v: string) => { const n = parseAmount(v, currency); if (n < 0) throw new Error('Commitments and reserves must be zero or positive.'); return String(n); };
      const res = await apiFetch('/api/allocation/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currency, from, to, additionalDeductionsMinor: minor(deductions), outstandingMinor: minor(obligations), reservesMinor: minor(reserves), categories: categories.map(c => ({ name: c.name, basisPoints: points(c.percent)! })) }) });
      const data = await res.json();
      if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Allocation preview failed.');
      setPreview(data as Preview);
    } catch (err) { setError(err instanceof Error ? err.message : 'Allocation preview failed.'); } finally { setBusy(false); }
  }
  if (!is_owner) return <section className="financial-dashboard"><h1>Financial overview</h1><Tile><p>This account does not own the personal financial register. Its records are restricted to the local financial owner.</p></Tile></section>;
  const amount = (v: string) => money(v, currency);
  const display = (v: string | undefined) => loading ? 'Loading…' : summaryError ? 'Unavailable' : amount(v ?? '0');
  return <section className="financial-dashboard">
    <div className="fd-heading"><div><p className="fd-eyebrow">BANKARA / MAIN DASHBOARD</p><h1>Financial overview</h1><p className="fd-welcome">Welcome, {email}.</p></div><div className="fd-links"><Link className="cds--btn cds--btn--secondary" to="/financial">Accounts</Link><Link className="cds--btn cds--btn--ghost" to="/transactions">Journal</Link><Button kind="ghost" hasIconOnly renderIcon={Renew} iconDescription="Refresh records" aria-label="Refresh records" tooltipPosition="bottom" disabled={busy} onClick={() => { invalidate(); setRefresh(v => v + 1); }} /></div></div>
    <Tile className="fd-capital-card"><h2>Total Capital ({currency})</h2><strong>{display(selected?.balanceMinor)}</strong></Tile>
    <AllocationStrip categories={categories.map(c => ({ id: c.id, name: c.name, basisPoints: points(c.percent) ?? 0 }))} total={total} onEdit={() => document.getElementById('fd-policy-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />

    {summaryError && <InlineNotification kind="error" title="Summary unavailable" subtitle={summaryError} hideCloseButton />}
    <div className="fd-kpis">
      {([{ label: 'Total balance', value: selected?.balanceMinor }, { label: 'Total income received', value: selected?.incomeMinor }, { label: 'Total expenses paid', value: selected?.expenseMinor }, { label: 'Net cash flow', value: selected?.netFlowMinor }]).map(({ label, value }) => <Tile className="fd-kpi" key={label}><p>{label}</p><strong>{display(value)}</strong></Tile>)}
    </div>
    {!loading && !summaryError && !selected && <p className="fd-note">No {currency} accounts yet.</p>}
    <CashFlowTrend currency={currency} to={today} refresh={refresh} />
    <CurrencyConverter />
    <div id="fd-policy-editor" className="fd-section-title"><h2>Capital allocation planner</h2><p>Modify your distribution of capital.</p></div>
    <form onSubmit={calculate} className="fd-plan">
      <fieldset disabled={busy} className="fd-fieldset"><legend className="fd-sr">Allocation inputs</legend>
        <div className="fd-plan-grid">
          <Tile className="fd-panel"><h3>1. Period and Commitments</h3><div className="fd-date-grid"><TextInput id="fd-from" type="date" labelText="From" value={from} required onChange={e => { invalidate(); setFrom(e.target.value); }} /><TextInput id="fd-to" type="date" labelText="To" value={to} required onChange={e => { invalidate(); setTo(e.target.value); }} /></div>
            <TextInput id="fd-deduction" labelText="Additional deductions not recorded" value={deductions} required onChange={e => { invalidate(); setDeductions(e.target.value); }} />
            <TextInput id="fd-obligation" labelText="Unpaid obligations (not recorded as expenses)" value={obligations} required onChange={e => { invalidate(); setObligations(e.target.value); }} />
            <TextInput id="fd-reserve" labelText="Reserved funds (not counted above)" value={reserves} required onChange={e => { invalidate(); setReserves(e.target.value); }} />

          </Tile>
          <Tile className="fd-panel"><div className="fd-panel-head"><h3>2. Capital Distribution</h3><span className={valid ? 'fd-valid' : 'fd-note'}>{percentText(total)} assigned</span></div>
            <div className="fd-policy-list">{categories.map((c, i) => <div className="fd-policy-row" key={c.id}><TextInput id={'fd-name-' + c.id} labelText={'Category ' + (i + 1)} value={c.name} required onChange={e => edit(c.id, 'name', e.target.value)} /><TextInput id={'fd-percent-' + c.id} labelText="Share (%)" value={c.percent} required onChange={e => edit(c.id, 'percent', e.target.value)} /><Button type="button" kind="ghost" size="sm" disabled={categories.length === 1} onClick={() => { invalidate(); setCategories(rows => rows.filter(r => r.id !== c.id)); }} aria-label={'Remove category ' + (i + 1)}>Remove</Button></div>)}</div>
            <div className="fd-links"><Button type="button" kind="tertiary" size="sm" disabled={categories.length >= 20} onClick={() => { invalidate(); setCategories(rows => [...rows, { id: nextId, name: '', percent: '' }]); setNextId(v => v + 1); }}>Add category</Button></div>
            <div className="fd-meter" aria-label={'Configured total ' + percentText(total)}><span style={{ width: Math.min(100, total / 100) + '%' }} /></div>
          </Tile>
        </div>
        <div className="fd-actions"><Button type="submit" disabled={!valid || busy}>{busy ? 'Calculating…' : 'Calculate allocation'}</Button></div>
      </fieldset>
      {error && <InlineNotification kind="error" title="Calculation unavailable" subtitle={error} hideCloseButton />}
    </form>
    {preview && <div className="fd-results"><Tile className="fd-panel"><h3>3. Cash-flow calculation</h3><p>{preview.from} to {preview.to} · {preview.currency}</p><dl className="fd-totals">{[['Received income', preview.incomeMinor], ['Paid expenses', preview.expenseMinor], ['Net recorded cash flow', preview.netFlowMinor], ['Additional deductions', preview.additionalDeductionsMinor], ['Outstanding obligations', preview.outstandingMinor], ['Already reserved', preview.reservesMinor], ['Remaining after commitments', preview.remainingMinor], ['Nonnegative planning amount', preview.previewBaseMinor]].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{amount(value)}</dd></div>)}</dl>{BigInt(preview.remainingMinor) < 0n && <InlineNotification kind="warning" title="Recorded cash-flow shortfall" subtitle="There is no positive planning amount for this period." hideCloseButton />}<p className="fd-note">Planning amount, not a verified available balance.</p></Tile>
      <Tile className="fd-panel"><h3>4. Proposed distribution</h3><div className="fd-distribution" role="img" aria-label="Allocation percentage breakdown">{preview.categories.filter(c => c.basisPoints > 0).map((c, i) => <span key={c.name} className={'fd-segment fd-color-' + i % 6} style={{ width: c.basisPoints / 100 + '%' }} title={c.name + ' ' + percentText(c.basisPoints)} />)}</div><div className="fd-table"><Table><TableHead><TableRow><TableHeader>Category</TableHeader><TableHeader>Target</TableHeader><TableHeader>Proposed amount</TableHeader></TableRow></TableHead><TableBody>{preview.categories.map(c => <TableRow key={c.name}><TableCell>{c.name}</TableCell><TableCell>{percentText(c.basisPoints)}</TableCell><TableCell>{amount(c.proposedMinor)}</TableCell></TableRow>)}<TableRow><TableCell>Total</TableCell><TableCell>100%</TableCell><TableCell>{amount(preview.previewBaseMinor)}</TableCell></TableRow></TableBody></Table></div><p className="fd-note">Unsaved allocation preview.</p></Tile></div>}
  </section>;
}
