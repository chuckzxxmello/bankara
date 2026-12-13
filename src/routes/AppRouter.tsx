import { LocalApp } from '../local/LocalApp';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { SpreadsheetSync } from '../pages/SpreadsheetSync';
import { Welcome } from '../pages/Welcome';
import { Dashboard } from '../pages/Dashboard';
import { Transactions } from '../pages/Transactions';
import { Settings } from '../pages/Settings';
import { VerifyEmail } from '../pages/VerifyEmail';
import { ResetPassword } from '../pages/ResetPassword';
import { ConfirmPasswordChange } from '../pages/ConfirmPasswordChange';
import { AuthProvider, useAuth } from '../context/AuthContext';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) {
    return <div>Loading...</div>;
  }
  
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" />;
}

function FinancialRoute({ page }: { page: 'accounts' | 'journal' }) {
  const { is_owner } = useAuth();
  return import.meta.env.MODE !== 'legacy' && is_owner ? <LocalApp key={page} initialPage={page} /> : <Navigate to="/dashboard" replace />;
}

function LandingRedirect() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <div>Loading...</div>;
  return <Navigate to={isAuthenticated?'/dashboard':'/login'} replace />;
}
function SpreadsheetRoute() {
  const {is_owner}=useAuth();
  return import.meta.env.MODE !== 'legacy' && is_owner ? <SpreadsheetSync/> : <Navigate to="/dashboard" replace/>;
}

function DashboardLayoutWrapper() {
  return (
    <ProtectedRoute>
      <DashboardLayout />
    </ProtectedRoute>
  );
}

export function AppRouter() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Routes WITH the main layout (header, footer, etc.) */}
          <Route path="/" element={<LandingRedirect />} />

          {/* Routes WITHOUT the main layout (fullscreen components) */}
          <Route path="/login" element={<Welcome />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/confirm-password-change" element={<ConfirmPasswordChange />} />
          
          {/* Protected Dashboard Routes */}
          <Route element={<DashboardLayoutWrapper />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/transactions" element={import.meta.env.MODE === 'legacy' ? <Transactions /> : <FinancialRoute page="journal" />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/financial" element={<FinancialRoute page="accounts" />} />
            <Route path="/spreadsheets" element={<SpreadsheetRoute />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
