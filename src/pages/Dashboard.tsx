import { Dashboard as LegacyWalletDashboard } from './LegacyWalletDashboard';
import { FinancialDashboard } from './FinancialDashboard';

export function Dashboard() {
  return import.meta.env.MODE === 'legacy' ? <LegacyWalletDashboard /> : <FinancialDashboard />;
}
