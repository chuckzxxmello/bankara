import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Header,
  HeaderName,
  HeaderGlobalBar,
  Button,
  SideNav,
  SideNavItems,
  SideNavLink,
  HeaderMenuButton
} from '@carbon/react';
import { Dashboard, Settings, Document, DataTable, Renew } from '@carbon/icons-react';
import { useAuth } from '../../context/AuthContext';
import './DashboardLayout.css';

export function DashboardLayout() {
  const [isSideNavExpanded, setIsSideNavExpanded] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const { logout, is_owner } = useAuth();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-container">
      <Header aria-label="Bankara Dashboard">
        <HeaderMenuButton
          aria-label="Open menu"
          isCollapsible
          onClick={() => setIsSideNavExpanded(!isSideNavExpanded)}
          isActive={isSideNavExpanded}
        />
        <HeaderName prefix="Bankara" onClick={() => navigate('/dashboard')}>
          {import.meta.env.MODE === 'legacy' ? 'Wallet' : 'Financial Systems'}
        </HeaderName>
        <HeaderGlobalBar>
          <Button kind="danger--ghost" size="sm" onClick={handleLogout}>
            Log Out
          </Button>
        </HeaderGlobalBar>

        <SideNav
          aria-label="Side navigation"
          expanded={isSideNavExpanded}
          isPersistent={false}
          onOverlayClick={() => setIsSideNavExpanded(false)}
        >
          <SideNavItems>
            <SideNavLink
              renderIcon={Dashboard}
              isActive={location.pathname === '/dashboard'}
              onClick={() => navigate('/dashboard')}
            >
              Dashboard
            </SideNavLink>
            {(import.meta.env.MODE === 'legacy' || is_owner) && <SideNavLink
              renderIcon={Document}
              isActive={location.pathname === '/transactions'}
              onClick={() => navigate('/transactions')}
            >
              {import.meta.env.MODE === 'legacy' ? 'Transactions' : 'Journal'}
            </SideNavLink>}
            {import.meta.env.MODE !== 'legacy' && is_owner && <SideNavLink
              renderIcon={DataTable}
              isActive={location.pathname === '/financial'}
              onClick={() => navigate('/financial')}
            >
              Accounts
            </SideNavLink>}
            {import.meta.env.MODE !== 'legacy' && is_owner && <SideNavLink
              renderIcon={Renew}
              isActive={location.pathname === '/spreadsheets'}
              onClick={() => navigate('/spreadsheets')}
            >
              Sync
            </SideNavLink>}
            <SideNavLink
              renderIcon={Settings}
              isActive={location.pathname === '/settings'}
              onClick={() => navigate('/settings')}
            >
              Settings
            </SideNavLink>
          </SideNavItems>
        </SideNav>
      </Header>

      <main className={`dashboard-content ${isSideNavExpanded ? 'content-expanded' : ''}`}>
        <Outlet />
      </main>
    </div>
  );
}
