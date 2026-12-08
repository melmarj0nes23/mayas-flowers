import { useCallback, useEffect, useState } from 'react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import type {
  AdminAuthStatus,
  AdminSection,
  OrderDraftPrefill,
} from '../types/admin';
import type { BranchId } from '../types/storefront';
import { adminApi, setAdminTokenResolver } from './api/adminClient';
import {
  isLocalPreviewEnabled,
  setLocalPreviewEnabled,
} from './api/localPreviewStore';
import { AdminAuthGate } from './components/AdminAuthGate';
import { AdminLayout, type AdminNavBadges } from './components/AdminLayout';
import { AdminQuickFindModal } from './components/AdminQuickFindModal';
import { AdminToastProvider } from './components/AdminToastContext';
import { CustomersPage } from './pages/CustomersPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { InquiriesPage } from './pages/InquiriesPage';
import { OrdersPage } from './pages/OrdersPage';
import { OverviewPage } from './pages/OverviewPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { ProductsPage } from './pages/ProductsPage';
import { RolesPage } from './pages/RolesPage';
import { SettingsPage } from './pages/SettingsPage';

const ADMIN_BRANCH_STORAGE_KEY = 'mayas_admin_branch_v1';

function readStoredAdminBranch(): BranchId | 'all' {
  try {
    const raw = window.localStorage.getItem(ADMIN_BRANCH_STORAGE_KEY);
    if (raw === 'calaca' || raw === 'lemery' || raw === 'all') return raw;
  } catch {
    // ignore storage errors
  }
  return 'all';
}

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
  const { isLoaded, isSignedIn, getToken, signOut } = useAppAuth();
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId | 'all'>(
    readStoredAdminBranch
  );

  // QoL Shell State
  const [badges, setBadges] = useState<AdminNavBadges>({});
  const [quickFindOpen, setQuickFindOpen] = useState(false);
  const [focusedOrderId, setFocusedOrderId] = useState<string | null>(null);
  const [focusedInquiryId, setFocusedInquiryId] = useState<string | null>(null);
  const [focusedCustomerId, setFocusedCustomerId] = useState<string | null>(
    null
  );
  const [orderDraftPrefill, setOrderDraftPrefill] =
    useState<OrderDraftPrefill | null>(null);

  const handleChangeBranch = useCallback((nextBranch: BranchId | 'all') => {
    setSelectedBranchId(nextBranch);
    try {
      window.localStorage.setItem(ADMIN_BRANCH_STORAGE_KEY, nextBranch);
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshBadges = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const overview = await adminApi.getOverview(selectedBranchId);
      setBadges({
        orders: overview.metrics.pendingOrdersCount,
        payments: overview.metrics.pendingPaymentsCount,
        inquiries: overview.metrics.openInquiriesCount,
      });
    } catch {
      // ignore badge background refresh failures
    }
  }, [isAuthenticated, selectedBranchId]);

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      if (isLoaded && isSignedIn) {
        setAdminTokenResolver(getToken);
      } else {
        setAdminTokenResolver(null);
      }
      const status = await adminApi.getAuthStatus();
      if (!status.authenticated) {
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
  }, [getToken, isLoaded, isSignedIn]);

  useEffect(() => {
    if (!isLoaded) return;
    checkStatus();
  }, [checkStatus, isLoaded]);

  useEffect(() => {
    if (!isAuthenticated) return;
    refreshBadges();
  }, [isAuthenticated, refreshBadges, activeSection]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickFindOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAuthenticated]);

  const handleAuthenticated = async () => {
    setIsAuthenticated(true);
    await checkStatus();
  };

  const handleSignOut = async () => {
    setLocalPreviewEnabled(false);
    setAdminTokenResolver(null);
    setIsAuthenticated(false);
    await signOut();
    await checkStatus();
  };

  const handleExitLocalPreview = async () => {
    setLocalPreviewEnabled(false);
    setIsAuthenticated(false);
    await checkStatus();
  };

  const handleOpenOrder = useCallback(
    (orderId: string) => {
      setFocusedOrderId(orderId);
      onSelectSection('orders');
    },
    [onSelectSection]
  );

  const handleOpenCustomer = useCallback(
    (customerId: string) => {
      setFocusedCustomerId(customerId);
      onSelectSection('customers');
    },
    [onSelectSection]
  );

  const handleOpenInquiry = useCallback(
    (inquiryId: string) => {
      setFocusedInquiryId(inquiryId);
      onSelectSection('inquiries');
    },
    [onSelectSection]
  );

  const handleStartOrderWithPrefill = useCallback(
    (prefill: OrderDraftPrefill) => {
      setOrderDraftPrefill(prefill);
      onSelectSection('orders');
    },
    [onSelectSection]
  );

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
    <AdminToastProvider>
      <AdminLayout
        activeSection={activeSection}
        selectedBranchId={selectedBranchId}
        currentRole={authStatus?.currentRole}
        currentEmail={authStatus?.currentEmail}
        badges={badges}
        localPreviewActive={isLocalPreviewEnabled()}
        onExitLocalPreview={handleExitLocalPreview}
        onOpenQuickFind={() => setQuickFindOpen(true)}
        onChangeBranch={handleChangeBranch}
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
                onOpenOrder={handleOpenOrder}
                onDataChanged={refreshBadges}
              />
            )}
            {activeSection === 'orders' && (
              <OrdersPage
                branchId={selectedBranchId}
                focusedOrderId={focusedOrderId}
                onClearFocusedOrder={() => setFocusedOrderId(null)}
                draftPrefill={orderDraftPrefill}
                onClearDraftPrefill={() => setOrderDraftPrefill(null)}
                onDataChanged={refreshBadges}
              />
            )}
            {activeSection === 'products' && <ProductsPage />}
            {activeSection === 'payments' && (
              <PaymentsPage
                branchId={selectedBranchId}
                onOpenOrder={handleOpenOrder}
                onDataChanged={refreshBadges}
              />
            )}
            {activeSection === 'expenses' && (
              <ExpensesPage branchId={selectedBranchId} />
            )}
            {activeSection === 'customers' && (
              <CustomersPage
                focusedCustomerId={focusedCustomerId}
                onClearFocusedCustomer={() => setFocusedCustomerId(null)}
                onCreateOrderForCustomer={handleStartOrderWithPrefill}
              />
            )}
            {activeSection === 'inquiries' && (
              <InquiriesPage
                branchId={selectedBranchId}
                focusedInquiryId={focusedInquiryId}
                onClearFocusedInquiry={() => setFocusedInquiryId(null)}
                onConvertToOrder={handleStartOrderWithPrefill}
                onDataChanged={refreshBadges}
              />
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

      <AdminQuickFindModal
        open={quickFindOpen}
        branchId={selectedBranchId}
        onClose={() => setQuickFindOpen(false)}
        onSelectOrder={handleOpenOrder}
        onSelectCustomer={handleOpenCustomer}
        onSelectInquiry={handleOpenInquiry}
        onNavigateSection={onSelectSection}
        onCreateNewOrder={() =>
          handleStartOrderWithPrefill({
            branchId: selectedBranchId === 'all' ? 'calaca' : selectedBranchId,
          })
        }
      />
    </AdminToastProvider>
  );
}
