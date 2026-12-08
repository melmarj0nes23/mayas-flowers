import { useEffect, useState, type ReactNode } from 'react';
import {
  CreditCard,
  ExternalLink,
  Flower2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Receipt,
  Search,
  Settings,
  Shield,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { buildRoutePath, shouldInterceptNavClick } from '../../routing/routes';
import type { AdminSection, StudioRole } from '../../types/admin';
import type { BranchId } from '../../types/storefront';

export interface AdminNavBadges {
  orders?: number;
  payments?: number;
  inquiries?: number;
}

interface AdminLayoutProps {
  activeSection: AdminSection;
  selectedBranchId: BranchId | 'all';
  currentRole?: StudioRole;
  currentEmail?: string;
  badges?: AdminNavBadges;
  localPreviewActive?: boolean;
  onExitLocalPreview?: () => void;
  onOpenQuickFind: () => void;
  onChangeBranch: (branchId: BranchId | 'all') => void;
  onSelectSection: (section: AdminSection) => void;
  onNavigateStorefront: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Flower2 },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'inquiries', label: 'Inquiries', icon: MessageSquare },
  { id: 'roles', label: 'Team & Roles', icon: Shield, adminOnly: true },
  { id: 'settings', label: 'Settings', icon: Settings, adminOnly: true },
];

function formatRoleTitle(role?: StudioRole): string {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  if (role === 'staff') return 'Studio Staff';
  return 'Studio Admin';
}

export function AdminLayout({
  activeSection,
  selectedBranchId,
  currentRole,
  currentEmail,
  badges,
  localPreviewActive = false,
  onExitLocalPreview,
  onOpenQuickFind,
  onChangeBranch,
  onSelectSection,
  onNavigateStorefront,
  onSignOut,
  children,
}: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || currentRole !== 'staff'
  );

  const activeNav =
    visibleNavItems.find((item) => item.id === activeSection) ??
    NAV_ITEMS.find((item) => item.id === activeSection) ??
    NAV_ITEMS[0];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    section: AdminSection
  ) => {
    if (shouldInterceptNavClick(e)) {
      e.preventDefault();
      onSelectSection(section);
      setMobileMenuOpen(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E9DED3]">
      <div className="px-4 py-3.5 border-b border-[#E9DED3] flex items-center justify-between gap-2">
        <a
          href="/admin"
          onClick={(e) => handleNavClick(e, 'overview')}
          className="flex items-center gap-2.5 min-w-0"
        >
          <img
            src="/assets/maya-logo.png"
            alt="Maya's Flower Shop"
            className="w-8 h-8 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-serif text-lg text-[#493D36] leading-tight truncate">
              Maya&apos;s Studio
            </p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68]">
              Admin Workspace
            </p>
          </div>
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[#6A5E56] hover:text-[#493D36]"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        className="flex-1 px-2.5 py-2.5 space-y-0.5 overflow-y-auto"
        aria-label="Admin sections"
      >
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection;
          const href = buildRoutePath('admin', 'all', item.id);
          const badgeCount =
            item.id === 'orders'
              ? badges?.orders
              : item.id === 'payments'
                ? badges?.payments
                : item.id === 'inquiries'
                  ? badges?.inquiries
                  : undefined;
          return (
            <a
              key={item.id}
              href={href}
              onClick={(e) => handleNavClick(e, item.id)}
              className={`flex items-center justify-between gap-2 px-3 py-2 text-sm transition-colors ${
                isActive
                  ? 'bg-[#F7F4EF] text-[#493D36] font-medium border-l-2 border-[#777C68]'
                  : 'text-[#6A5E56] hover:text-[#493D36] hover:bg-[#F7F4EF]/60 border-l-2 border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof badgeCount === 'number' && badgeCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-medium tabular-nums bg-[#E9DED3] text-[#493D36] rounded-full shrink-0">
                  {badgeCount > 99 ? '99+' : badgeCount}
                </span>
              )}
            </a>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[#E9DED3] space-y-1.5">
        {(currentEmail || currentRole) && (
          <div className="px-2.5 py-1.5 bg-[#F7F4EF]/70 border border-[#E9DED3]">
            <p className="text-[10px] uppercase tracking-[0.14em] text-[#777C68]">
              {formatRoleTitle(currentRole)}
            </p>
            {currentEmail && (
              <p className="text-[11px] text-[#493D36] truncate">
                {currentEmail}
              </p>
            )}
          </div>
        )}
        <a
          href="/"
          onClick={(e) => {
            if (shouldInterceptNavClick(e)) {
              e.preventDefault();
              onNavigateStorefront();
            }
          }}
          className="flex items-center justify-between px-2.5 py-1.5 text-xs text-[#493D36] bg-[#F7F4EF] hover:bg-[#E9DED3]/60 transition-colors"
        >
          <span>View Storefront</span>
          <ExternalLink className="w-3.5 h-3.5 text-[#6A5E56]" />
        </a>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#6A5E56] hover:text-[#8F4A43] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#493D36] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-56 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Overlay Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#493D36]/35"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] h-dvh z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#F7F4EF]/95 backdrop-blur-sm border-b border-[#E9DED3] px-3 sm:px-6 py-2.5 sm:py-3">
          <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 bg-white border border-[#E9DED3] text-[#493D36] shrink-0"
                aria-label="Open admin menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <p className="hidden sm:block text-[10px] uppercase tracking-[0.16em] text-[#777C68] leading-none mb-0.5">
                  Maya&apos;s Flower Shop
                </p>
                <h1 className="font-serif text-xl sm:text-2xl text-[#493D36] leading-tight truncate">
                  {activeNav.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {localPreviewActive && (
                <button
                  type="button"
                  onClick={onExitLocalPreview}
                  title="Running in local dev preview with sample data. Click to exit."
                  className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#E9DED3]/70 border border-[#C9AFA3] text-[11px] font-medium text-[#493D36] hover:bg-[#E9DED3] transition-colors"
                >
                  <span>Local Preview</span>
                  <X className="w-3 h-3" />
                </button>
              )}

              <button
                type="button"
                onClick={onOpenQuickFind}
                className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-white border border-[#E9DED3] text-xs sm:text-sm text-[#6A5E56] hover:text-[#493D36] hover:border-[#C9AFA3] transition-colors"
                aria-label="Quick find (Cmd+K)"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Quick Find</span>
                <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] bg-[#F7F4EF] border border-[#E9DED3] text-[#6A5E56]">
                  ⌘K
                </kbd>
              </button>

              <label className="sr-only" htmlFor="admin-branch-filter">
                Filter by branch
              </label>
              <select
                id="admin-branch-filter"
                value={selectedBranchId}
                onChange={(e) =>
                  onChangeBranch(e.target.value as BranchId | 'all')
                }
                className="px-2.5 sm:px-3 py-1.5 bg-white border border-[#E9DED3] text-xs sm:text-sm text-[#493D36] focus:outline-none focus:border-[#777C68] max-w-[140px] sm:max-w-none"
              >
                <option value="all">All Branches</option>
                <option value="calaca">Calaca Branch</option>
                <option value="lemery">Lemery Branch</option>
              </select>
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 sm:px-6 py-3.5 sm:py-5 pb-20 lg:pb-6">
          <div className="max-w-[1440px] mx-auto">{children}</div>
        </main>

        {/* Mobile Quick-Jump Bottom Bar (1-tap access to core daily tabs) */}
        <nav
          aria-label="Quick mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-sm border-t border-[#E9DED3] grid grid-cols-5 h-14 pb-[env(safe-area-inset-bottom)]"
        >
          {(
            [
              { id: 'overview', label: 'Home', icon: LayoutDashboard },
              { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: badges?.orders },
              { id: 'payments', label: 'Payments', icon: CreditCard, badge: badges?.payments },
              { id: 'inquiries', label: 'Inquiries', icon: MessageSquare, badge: badges?.inquiries },
            ] as Array<{
              id: AdminSection;
              label: string;
              icon: typeof LayoutDashboard;
              badge?: number;
            }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectSection(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] transition-colors ${
                  active ? 'text-[#493D36] font-semibold' : 'text-[#6A5E56]'
                }`}
              >
                <div className="relative">
                  <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.6} />
                  {typeof tab.badge === 'number' && tab.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[14px] h-[14px] inline-flex items-center justify-center rounded-full bg-[#493D36] text-[#F7F4EF] text-[9px] font-medium tabular-nums">
                      {tab.badge > 9 ? '9+' : tab.badge}
                    </span>
                  )}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] text-[#6A5E56]"
          >
            <Menu className="w-4 h-4" strokeWidth={1.6} />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
