import { useEffect, useState } from 'react';
import { currencies, type Currency } from './api';

// A browser preference, scoped to the signed-in account; never alters a ledger currency.
const currencyKey = (email: string) => 'bankara.reportingCurrency.' + email.trim().toLowerCase();
function loadCurrency(email: string): Currency {
  try {
    const value = localStorage.getItem(currencyKey(email));
    if (currencies.some(c => c === value)) return value as Currency;
  } catch { /* Browser storage can be disabled. */ }
  return 'PHP';
}
export function useReportingCurrency(email: string) {
  const [currency, setCurrency] = useState<Currency>(() => loadCurrency(email));
  useEffect(() => {
    setCurrency(loadCurrency(email));
    const update = (event: StorageEvent) => {
      if (event.key === currencyKey(email) || event.key === null) setCurrency(loadCurrency(email));
    };
    window.addEventListener('storage', update);
    return () => window.removeEventListener('storage', update);
  }, [email]);
  function saveCurrency(value: Currency) {
    if (!currencies.includes(value)) throw new Error('Unsupported reporting currency.');
    localStorage.setItem(currencyKey(email), value);
    setCurrency(value);
  }
  return { currency, saveCurrency };
}
export function localDay(now = new Date()) {
  return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
}
export function displayDay(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(year, month - 1, date));
}
export function useToday() {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const refresh = () => setToday(localDay());
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return today;
}
