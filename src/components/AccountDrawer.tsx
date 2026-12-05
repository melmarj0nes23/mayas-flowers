import { useEffect } from 'react';
import { LogOut, MapPin, User, X } from 'lucide-react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { BranchId, BranchInfo, StorefrontRoute } from '../types/storefront';

interface AccountDrawerProps {
  open: boolean;
  branches: BranchInfo[];
  selectedBranchId: BranchId;
  onSelectBranch: (id: BranchId) => void;
  onNavigate?: (route: StorefrontRoute) => void;
  onOpenAdmin?: () => void;
  onClose: () => void;
}

export function AccountDrawer({
  open,
  branches,
  selectedBranchId,
  onSelectBranch,
  onNavigate,
  onOpenAdmin,
  onClose,
}: AccountDrawerProps) {
  const { isSignedIn, user, signOut } = useAppAuth();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const navigateAndClose = (route: StorefrontRoute) => {
    onClose();
    onNavigate?.(route);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Client preferences"
      className="fixed inset-0 z-50 flex justify-end bg-[#493D36]/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-full bg-[#F7F4EF] border-l border-[#E9DED3] flex flex-col justify-between p-6 sm:p-8 overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between pb-5 border-b border-[#E9DED3]">
            <div className="flex items-center gap-2.5">
              <User className="w-4 h-4 stroke-[1.4] text-[#777C68]" aria-hidden="true" />
              <h2 className="font-serif text-[28px] font-normal text-[#493D36] leading-none">
                Client Studio
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close client studio panel"
              className="inline-flex items-center justify-center w-10 h-10 -mr-2 text-[#493D36] hover:text-[#777C68] transition-colors"
            >
              <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
            </button>
          </div>

          <div className="py-8 space-y-8">
            <div>
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-3">
                Preferred Branch
              </p>
              <div className="space-y-3">
                {branches.map((branch) => {
                  const isSelected = branch.id === selectedBranchId;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => onSelectBranch(branch.id)}
                      className={`w-full text-left p-4 border transition-colors ${
                        isSelected
                          ? 'bg-[#FFFFFF] border-[#493D36]'
                          : 'bg-[#E9DED3]/25 border-[#E9DED3] hover:border-[#C9AFA3]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-serif text-[22px] text-[#493D36]">
                          {branch.name}
                        </span>
                        <MapPin
                          className={`w-4 h-4 stroke-[1.4] ${
                            isSelected ? 'text-[#493D36]' : 'text-[#493D36]/40'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-[14px] leading-[1.55] text-[#493D36]/75">
                        {branch.address}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#E9DED3] pt-6">
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-3">
                Member Account
              </p>

              {isSignedIn && user ? (
                <div className="bg-white border border-[#E9DED3] p-4 space-y-4">
                  <div className="flex items-center gap-3">
                    {user.imageUrl ? (
                      <img
                        src={user.imageUrl}
                        alt={user.fullName || 'Client profile'}
                        className="w-10 h-10 rounded-full object-cover border border-[#E9DED3]"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#E9DED3] flex items-center justify-center text-[#493D36]">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-[15px] text-[#493D36] truncate">
                        {user.fullName || user.firstName || 'Client Account'}
                      </p>
                      <p className="text-[13px] text-[#493D36]/70 truncate">
                        {user.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <a
                      href={ROUTE_REGISTRY.account.path}
                      onClick={(e) => {
                        if (shouldInterceptNavClick(e)) {
                          e.preventDefault();
                          navigateAndClose('account');
                        }
                      }}
                      className="w-full py-2.5 px-4 bg-[#493D36] text-[#F7F4EF] text-center text-[13px] tracking-[0.14em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                    >
                      My Account &amp; Orders
                    </a>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut();
                        onClose();
                      }}
                      className="w-full py-2.5 px-4 border border-[#E9DED3] text-[#493D36] text-[13px] tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 hover:border-[#493D36] transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
                    Create an account or sign in to save your Batangas branch
                    preferences, recipient details, and view your orders.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <a
                      href={ROUTE_REGISTRY['sign-up'].path}
                      onClick={(e) => {
                        if (shouldInterceptNavClick(e)) {
                          e.preventDefault();
                          navigateAndClose('sign-up');
                        }
                      }}
                      className="py-3 px-4 bg-[#493D36] text-[#F7F4EF] text-center text-[13px] tracking-[0.14em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                    >
                      Create Account
                    </a>
                    <a
                      href={ROUTE_REGISTRY['sign-in'].path}
                      onClick={(e) => {
                        if (shouldInterceptNavClick(e)) {
                          e.preventDefault();
                          navigateAndClose('sign-in');
                        }
                      }}
                      className="py-3 px-4 border border-[#493D36] text-[#493D36] text-center text-[13px] tracking-[0.14em] uppercase font-medium hover:bg-[#493D36] hover:text-[#F7F4EF] transition-colors"
                    >
                      Sign In
                    </a>
                  </div>
                </div>
              )}

              {onOpenAdmin && (
                <div className="mt-5 pt-4 border-t border-[#E9DED3]/70">
                  <a
                    href={ROUTE_REGISTRY.admin.path}
                    onClick={(e) => {
                      if (shouldInterceptNavClick(e)) {
                        e.preventDefault();
                        onOpenAdmin();
                      }
                    }}
                    className="inline-block text-[13px] tracking-[0.12em] uppercase text-[#777C68] hover:text-[#493D36] border-b border-[#C9AFA3] pb-0.5 transition-colors"
                  >
                    Open Studio Admin
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3.5 px-6 border border-[#493D36] text-[#493D36] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#493D36] hover:text-[#F7F4EF] transition-colors mt-6"
        >
          Return to Storefront
        </button>
      </aside>
    </div>
  );
}
