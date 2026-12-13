import { useState } from 'react';
import { Select, SelectItem, InlineNotification } from '@carbon/react';
import { useAuth } from '../context/AuthContext';
import { currencies, currencySymbols, type Currency } from '../local/api';
import { useReportingCurrency } from '../local/reporting';

export function ReportingCurrency() {
  const { email } = useAuth();
  const { currency, saveCurrency } = useReportingCurrency(email ?? '');
  const [error, setError] = useState('');
  return <div className="settings-card bankara-currency-setting" style={{ backgroundColor: '#fff' }}>
    <h3>Set currency</h3>
    <p>Choose your preferred currency.</p>
    <Select id="settings-reporting-currency" value={currency} onChange={e => {
      try { saveCurrency(e.target.value as Currency); setError(''); }
      catch { setError('Unable to save your preference. Check browser storage settings.'); }
    }}>
      {currencies.map(c => <SelectItem key={c} value={c} text={currencySymbols[c] + ' ' + c} />)}
    </Select>
    {error && <InlineNotification kind="error" title="Currency not saved" subtitle={error} hideCloseButton />}
  </div>;
}
