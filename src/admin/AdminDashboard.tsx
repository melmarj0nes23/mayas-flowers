import { useCallback, useEffect, useState } from 'react';
import type { AdminAuthStatus, AdminSection } from '../types/admin';
import type { BranchId } from '../types/storefront';
import {
  adminApi,
  getAdminToken,
  setAdminToken,
  setAdminTokenResolver,
} from './api/adminClient';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminLayout } from './components/AdminLayout';
import { CustomersPage } from './pages/CustomersPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { InquiriesPage } from './pages/InquiriesPage';
import { OrdersPage } from './pages/OrdersPage';
import { OverviewPage } from './pages/OverviewPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ProductsPage } from './pages/ProductsPage';
import { SettingsPage } from './pages/SettingsPage';

interface AdminDashboardProps {
  activeSection: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  onExitToStorefront: () => void;
}

export function AdminDashboard({
  activeSection,
  onSelectSection,
  onExitToStorefront,
}: AdminDashboardProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(getAdminToken())
  );
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId | 'all'>(
    'all'
  );

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const status = await adminApi.getAuthStatus();
      setAuthStatus(status);
      setIsAuthenticated(status.authenticated);
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Unable to check Cloudflare Pages Functions status.'
      );
      setIsAuthenticated(false);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleSignOut = () => {
    setAdminToken(null);
    setAdminTokenResolver(null);
    setIsAuthenticated(false);
    checkStatus();
  };

  if (!isAuthenticated) {
    return (
      <AdminAuthGate
        authStatus={authStatus}
        statusError={statusError}
        loading={statusLoading}
        onRetryStatus={checkStatus}
        onAuthenticated={() => setIsAuthenticated(true)}
        onExitToStorefront={onExitToStorefront}
      />
    );
  }

  return (
    <AdminLayout
      activeSection={activeSection}
      selectedBranchId={selectedBranchId}
      onChangeBranch={setSelectedBranchId}
      onSelectSection={onSelectSection}
      onNavigateStorefront={onExitToStorefront}
      onSignOut={handleSignOut}
    >
      {activeSection === 'overview' && (
        <OverviewPage
          branchId={selectedBranchId}
          onNavigateSection={onSelectSection}
        />
      )}
      {activeSection === 'orders' && <OrdersPage branchId={selectedBranchId} />}
      {activeSection === 'products' && <ProductsPage />}
      {activeSection === 'payments' && (
        <PaymentsPage branchId={selectedBranchId} />
      )}
      {activeSection === 'expenses' && (
        <ExpensesPage branchId={selectedBranchId} />
      )}
      {activeSection === 'customers' && <CustomersPage />}
      {activeSection === 'inquiries' && (
        <InquiriesPage branchId={selectedBranchId} />
      )}
      {activeSection === 'settings' && <SettingsPage />}
    </AdminLayout>
  );
}
