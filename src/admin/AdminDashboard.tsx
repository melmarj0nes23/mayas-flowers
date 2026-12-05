import { useCallback, useEffect, useState } from 'react';
import { useAppAuth } from '../auth/ClerkAuthContext';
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
import { RolesPage } from './pages/RolesPage';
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
  const { isLoaded, isSignedIn, getToken } = useAppAuth();
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(
    Boolean(getAdminToken())
  );
  const [signedOutManually, setSignedOutManually] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId | 'all'>(
    'all'
  );

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      if (isLoaded && isSignedIn && !getAdminToken() && !signedOutManually) {
        setAdminTokenResolver(getToken);
      }
      const status = await adminApi.getAuthStatus();
      if (!status.authenticated && !getAdminToken()) {
        setAdminTokenResolver(null);
      }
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
  }, [getToken, isLoaded, isSignedIn, signedOutManually]);

  useEffect(() => {
    if (!isLoaded) return;
    checkStatus();
  }, [checkStatus, isLoaded]);

  const handleAuthenticated = async () => {
    setSignedOutManually(false);
    setIsAuthenticated(true);
    await checkStatus();
  };

  const handleSignOut = () => {
    setSignedOutManually(true);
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
        onAuthenticated={handleAuthenticated}
        onExitToStorefront={onExitToStorefront}
      />
    );
  }

  const isStaffRestricted =
    authStatus?.currentRole === 'staff' &&
    (activeSection === 'roles' || activeSection === 'settings');

  return (
    <AdminLayout
      activeSection={activeSection}
      selectedBranchId={selectedBranchId}
      currentRole={authStatus?.currentRole}
      currentEmail={authStatus?.currentEmail}
      onChangeBranch={setSelectedBranchId}
      onSelectSection={onSelectSection}
      onNavigateStorefront={onExitToStorefront}
      onSignOut={handleSignOut}
    >
      {isStaffRestricted ? (
        <div className="bg-white border border-[#E9DED3] p-8 text-center space-y-3">
          <h2 className="font-serif text-2xl text-[#493D36]">
            Administrator Access Required
          </h2>
          <p className="text-sm text-[#6A5E56]">
            Your Studio Staff role can manage orders, catalog, payments,
            expenses, customers, and inquiries. Role management and studio
            settings are restricted to Administrators.
          </p>
          <button
            type="button"
            onClick={() => onSelectSection('overview')}
            className="px-5 py-2.5 bg-[#493D36] text-white text-sm hover:bg-[#3A302A] transition-colors"
          >
            Return to Overview
          </button>
        </div>
      ) : (
        <>
          {activeSection === 'overview' && (
            <OverviewPage
              branchId={selectedBranchId}
              onNavigateSection={onSelectSection}
            />
          )}
          {activeSection === 'orders' && (
            <OrdersPage branchId={selectedBranchId} />
          )}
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
          {activeSection === 'roles' && (
            <RolesPage
              currentRole={authStatus?.currentRole}
              currentEmail={authStatus?.currentEmail}
            />
          )}
          {activeSection === 'settings' && <SettingsPage />}
        </>
      )}
    </AdminLayout>
  );
}
