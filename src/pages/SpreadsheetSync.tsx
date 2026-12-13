import { useState } from 'react';
import { Button, Tile, TextInput, Checkbox, InlineNotification, Select, SelectItem, Stack } from '@carbon/react';
import { apiFetch } from '../apiFetch';
import './FinancialDashboard.css';
type Preview = { token: string; accountsAdded: number; accountsEdited: number; journalAdded: number; journalEdited: number };
export function SpreadsheetSync() {
  const [source, setSource] = useState<'excel' | 'google'>('excel'), [replace, setReplace] = useState(false), [consent, setConsent] = useState(false), [reason, setReason] = useState(''), [preview, setPreview] = useState<Preview | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');
  async function action(mode: 'export' | 'preview' | 'apply') {
    setBusy(true); setMessage(''); setError(''); if (mode !== 'apply') setPreview(null);
    try {
      const body = mode === 'export' ? { source, replace, consent } : mode === 'preview' ? { source, consent } : { source, consent, token: preview?.token, reason };
      const r = await apiFetch('/api/spreadsheets/' + mode, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await r.json(); if (!r.ok) throw Error(data.error || 'Spreadsheet operation failed');
      if (mode === 'export') { setMessage(source === 'excel' ? 'Open in Excel: ' + data.path : 'Exported to the configured Bankara tab.'); setReplace(false); }
      if (mode === 'preview') setPreview(data as Preview);
      if (mode === 'apply') { setPreview(null); setReason(''); setMessage('Saved ' + data.accounts + ' account and ' + data.journal + ' journal changes. Export a new snapshot before further edits.'); }
    } catch (e) { setError(e instanceof Error ? e.message : 'Operation failed'); } finally { setBusy(false); }
  }
  return <section className="financial-dashboard"><div><p className="fd-eyebrow">BANKARA / SYNC TO SPREADSHEET</p><h1>Import or export data</h1></div><Tile className="fd-panel"><Stack gap={5}>
    <Select id="sync-source" labelText="Select type of spreadsheet application" value={source} disabled={busy} onChange={e => { setSource(e.target.value as 'excel' | 'google'); setPreview(null); setMessage(''); setError(''); setConsent(false); }}><SelectItem value="excel" text="Microsoft Excel (.xlsx)" /><SelectItem value="google" text="Google Sheets" /></Select>
    {source === 'google' && <Checkbox id="sync-consent" labelText="Allow sending my account and journal records to the configured Google spreadsheet" checked={consent} disabled={busy} onChange={(_, v) => { setConsent(v.checked); setPreview(null); }} />}
    <p>Import or export your existing spreadsheet data.</p>
    <Checkbox id="sync-replace" labelText="Replace existing spreadsheet (discard unapplied changes)" checked={replace} disabled={busy} onChange={(_, v) => setReplace(v.checked)} />
    <div className="fd-links"><Button disabled={busy || (source === 'google' && !consent)} onClick={() => void action('export')}>Export data</Button><Button kind="secondary" disabled={busy || (source === 'google' && !consent)} onClick={() => void action('preview')}>Preview saved changes</Button></div>
    {preview && <><h3>Pending changes</h3><p>{preview.accountsAdded} new accounts · {preview.accountsEdited} account edits · {preview.journalAdded} new journal records · {preview.journalEdited} journal corrections</p><TextInput id="sync-reason" labelText="Reason for changes" value={reason} maxLength={500} onChange={e => setReason(e.target.value)} /><Button disabled={busy || !reason.trim() || (source === 'google' && !consent)} onClick={() => void action('apply')}>Apply changes to SQLite</Button></>}
    {message && <InlineNotification kind="success" title="Spreadsheet" subtitle={message} hideCloseButton />}{error && <InlineNotification kind="error" title="Spreadsheet operation failed" subtitle={error} hideCloseButton />}
  </Stack></Tile></section>;
}
