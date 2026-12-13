import { TableSearch } from '../local/TableSearch';
import { matchesTableSearch, monthSearchLabel } from '../local/table-search';
import { useEffect, useState } from 'react';
import { Button, Tile, InlineNotification, Table, TableHead, TableRow, TableHeader, TableBody, TableCell } from '@carbon/react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { apiFetch } from '../apiFetch';
import { money, type Currency } from '../local/api';
import { displayDay } from '../local/reporting';

const palette = ['#0f62fe', '#009d9a', '#8a3ffc', '#ff832b', '#198038', '#d02670', '#0072c3', '#a56eff', '#005d5d', '#9f1853'];
export function AllocationStrip({ categories, total, onEdit }: { categories: { id: number; name: string; basisPoints: number }[]; total: number; onEdit: () => void }) {
  const visual = categories.filter(c => c.basisPoints > 0);
  const scale = Math.max(10000, total);
  return <Tile className="fd-panel fd-allocation-top">
    <div className="fd-panel-head"><div><h2>Capital allocation breakdown</h2>{total > 0 && <p>{import.meta.env.VITE_BANKARA_SAMPLE_DATA === '1' ? 'Total allocation' : 'Target allocation'}</p>}</div></div>
    <div className="fd-top-strip" role="img" aria-label={total === 0 ? 'Set allocation percentages' : visual.map(c => (c.name || 'Unnamed') + ' ' + (c.basisPoints / 100).toFixed(2) + '%').join(', ') + (total < 10000 ? ', ' + ((10000 - total) / 100).toFixed(2) + '% unassigned' : '')}>
      {visual.map(c => <div key={c.id} style={{ width: c.basisPoints / scale * 100 + '%', background: palette[c.id % palette.length] }} title={(c.name || 'Unnamed') + ' ' + (c.basisPoints / 100).toFixed(2) + '%'}>{c.basisPoints / scale >= .08 && <span>{(c.basisPoints / 100).toFixed(c.basisPoints % 100 === 0 ? 0 : 2)}%</span>}</div>)}
      {total < 10000 && <div className="fd-unassigned" style={{ width: (10000 - total) / 100 + '%' }}><span>{total === 0 ? 'Set allocation percentages' : ((10000 - total) / 100).toFixed(2) + '% unassigned'}</span></div>}
    </div>
    {visual.length > 0 && <div className="fd-allocation-legend">{visual.map(c => <div key={c.id}><i style={{ background: palette[c.id % palette.length] }} /><span>{c.name || 'Unnamed category'}</span><strong>{(c.basisPoints / 100).toFixed(2)}%</strong></div>)}</div>}
    {total > 10000 && <p className="fd-note">Shares exceed 100%.</p>}
    <div className="fd-links"><Button kind="tertiary" size="sm" onClick={onEdit}>Edit percentages</Button></div>
  </Tile>;
}
type Month = { month: string; incomeMinor: string; expenseMinor: string; netMinor: string; count: number };
type Report = { currency: Currency; from: string; to: string; months: Month[] };
export function CashFlowTrend({ currency, to, refresh }: { currency: Currency; to: string; refresh: number }) {
  const [report, setReport] = useState<Report | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [page, setPage] = useState(1);
  useEffect(() => {
    const ctrl = new AbortController(); setReport(null); setError(''); setLoading(true); setPage(1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(to)) { setLoading(false); return () => ctrl.abort(); }
    apiFetch('/api/reports/cash-flow?' + new URLSearchParams({ currency, to }), { signal: ctrl.signal }).then(async res => { if (!res.ok) throw new Error('Cash-flow history could not be loaded.'); return res.json() as Promise<Report>; }).then(r => { if (!ctrl.signal.aborted) setReport(r); }).catch(err => { if (!ctrl.signal.aborted) setError(err.message); }).finally(() => { if (!ctrl.signal.aborted) setLoading(false); });
    return () => ctrl.abort();
  }, [currency, to, refresh]);
  const scale = currency === 'JPY' ? 1 : 100;
  const points = report?.months.map(m => ({ ...m, income: Number(m.incomeMinor) / scale, expense: Number(m.expenseMinor) / scale, net: Number(m.netMinor) / scale })) ?? [];
  const series = [['income', 'Income', '#0f62fe'], ['expense', 'Expenses', '#da1e28'], ['net', 'Net flow', '#198038']] as const;
  const hasData = report?.months.some(m => m.count > 0);
  const [monthSearch, setMonthSearch] = useState('');
  const filteredMonths = (report?.months ?? []).filter(m => matchesTableSearch(monthSearch, [m.month, monthSearchLabel(m.month), currency, money(m.incomeMinor, currency), money(m.expenseMinor, currency), money(m.netMinor, currency), m.count]));
  const pageSize = 6;
  const pageCount = Math.max(1, Math.ceil(filteredMonths.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), pageCount);
  const pageRows = filteredMonths.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  return <Tile className="fd-panel"><div className="fd-panel-head"><div><h2>Total cash-flow trend</h2><p>As of {displayDay(to)} ({currency})</p></div></div>
    {error && <InlineNotification kind="error" title="Cash flow unavailable" subtitle={error} hideCloseButton />}
    {loading && <p>Loading recorded history…</p>}
    {!loading && !error && report && !hasData && <p>No transactions this period.</p>}{!loading && !error && !report && <p>Select an end date.</p>}
    {report && <div className="fd-trend-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 10, right: 18, bottom: 5, left: 12 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="month" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} width={76} /><Tooltip content={({ active, payload, label }) => { const row = payload?.[0]?.payload as Month | undefined; return active && row ? <div className="fd-chart-tooltip"><strong>{label}</strong><p>Income: {money(row.incomeMinor, currency)}</p><p>Expenses: {money(row.expenseMinor, currency)}</p><p>Net flow: {money(row.netMinor, currency)}</p><p>{row.count} movements</p></div> : null; }} /><Legend />{series.map(([key, name, stroke]) => <Line key={key} type="linear" dataKey={key} name={name} stroke={stroke} strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />)}</LineChart></ResponsiveContainer></div>}
    {report && <><TableSearch id="cash-flow" value={monthSearch} onChange={value => { setMonthSearch(value); setPage(1); }} />
      <div className="fd-table fd-monthly-table"><Table><TableHead><TableRow>{['Month', 'Income', 'Expenses', 'Net flow', 'Records'].map(x => <TableHeader key={x}>{x}</TableHeader>)}</TableRow></TableHead><TableBody>{pageRows.map(m => <TableRow key={m.month}><TableCell>{m.month}</TableCell><TableCell>{money(m.incomeMinor, currency)}</TableCell><TableCell>{money(m.expenseMinor, currency)}</TableCell><TableCell>{money(m.netMinor, currency)}</TableCell><TableCell>{m.count}</TableCell></TableRow>)}</TableBody></Table></div>
      {filteredMonths.length === 0 && <p>No matching months.</p>}
      <nav className="fd-pagination" aria-label="Monthly cash-flow table pagination">
        <p aria-live="polite">{filteredMonths.length ? (currentPage - 1) * pageSize + 1 : 0}–{Math.min(currentPage * pageSize, filteredMonths.length)} of {filteredMonths.length} months · Page {currentPage} of {pageCount}</p>
        <div className="fd-pagination-controls">
          <Button type="button" kind="ghost" size="sm" aria-label="First page" disabled={currentPage === 1} onClick={() => setPage(1)}>{'<<'}</Button>
          <Button type="button" kind="ghost" size="sm" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{'<'}</Button>
          <span className="fd-page-number" aria-current="page" aria-label={'Page ' + currentPage}>{currentPage}</span>
          <Button type="button" kind="ghost" size="sm" aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>{'>'}</Button>
          <Button type="button" kind="ghost" size="sm" aria-label="Last page" disabled={currentPage === pageCount} onClick={() => setPage(pageCount)}>{'>>'}</Button>
        </div>
      </nav></>}
  </Tile>;
}
