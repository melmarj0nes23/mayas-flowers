import { useState } from 'react';
import {
  ArrowLeft,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAppAuth } from '../../auth/ClerkAuthContext';
import type { AdminAuthStatus } from '../../types/admin';
import { adminApi, setAdminTokenResolver } from '../api/adminClient';
import { setLocalPreviewEnabled } from '../api/localPreviewStore';

interface AdminAuthGateProps {
  authStatus: AdminAuthStatus | null;
  statusError: string | null;
  loading: boolean;
  onRetryStatus: () => void;
  onAuthenticated: () => void;
  onExitToStorefront: () => void;
}

export function AdminAuthGate({
  authStatus,
  statusError,
  loading,
  onRetryStatus,
  onAuthenticated,
  onExitToStorefront,
}: AdminAuthGateProps) {
  const { clerkEnabled, isSignedIn, user, getToken, openSignIn, signOut } =
    useAppAuth();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canClaimWithClerk = Boolean(
    authStatus?.canClaimClerkOwner && isSignedIn && user
  );

  const handleClerkOwnerClaim = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      setAdminTokenResolver(getToken);
      await adminApi.claimClerkOwner();
      onAuthenticated();
    } catch (err) {
      setAdminTokenResolver(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to claim store owner access with Clerk.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleClerkAdminVerify = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      setAdminTokenResolver(getToken);
      const status = await adminApi.getAuthStatus();
      if (status.authenticated) {
        onAuthenticated();
      } else {
        setAdminTokenResolver(null);
        setErrorMessage(
          `Your Clerk account (${user?.email ?? 'signed-in user'}) does not have an Admin or Staff role yet. Ask a Super Admin to assign this email under Team & Roles, or add it to CLERK_ADMIN_EMAILS in Cloudflare Pages.`
        );
      }
    } catch (err) {
      setAdminTokenResolver(null);
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to verify Clerk admin access.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMessage(null);
    setAdminTokenResolver(null);
    await signOut();
    onRetryStatus();
  };

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#493D36] flex flex-col justify-center px-4 sm:px-6 py-8 sm:py-12">
      <div className="w-full max-w-md mx-auto">
        <button
          type="button"
          onClick={onExitToStorefront}
          className="inline-flex items-center gap-2 text-sm text-[#6A5E56] hover:text-[#493D36] mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Storefront</span>
        </button>

        <div className="bg-white border border-[#E9DED3] p-6 sm:p-8 md:p-10">
          <div className="flex items-center gap-3 mb-6">
            <img
              src="/assets/maya-logo.png"
              alt="Maya's Flower Shop"
              className="w-11 h-11 rounded-full object-cover"
            />
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-[#777C68] font-medium">
                Studio Operations
              </p>
              <h1 className="font-serif text-2xl text-[#493D36]">
                Maya&apos;s Flower Shop
              </h1>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 py-4">
              <div className="h-4 bg-[#E9DED3]/60 w-3/4 animate-pulse" />
              <div className="h-10 bg-[#E9DED3]/40 w-full animate-pulse" />
              <div className="h-10 bg-[#E9DED3]/60 w-full animate-pulse" />
            </div>
          ) : statusError || !authStatus?.d1Available ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-[#F7F4EF] border border-[#E9DED3]">
                <ShieldAlert className="w-5 h-5 text-[#8F4A43] shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed text-[#493D36]">
                  <p className="font-medium mb-1">
                    Cloudflare Pages Functions &amp; D1 Required
                  </p>
                  <p className="text-[#6A5E56]">
                    {statusError ||
                      'The D1 database binding (DB) or schema tables are not active in this runtime yet. Apply the SQL migrations to mayas-flowers-db and serve via Cloudflare Pages or wrangler pages dev.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRetryStatus}
                className="w-full py-3 bg-[#493D36] text-white text-sm font-medium tracking-wide hover:bg-[#3A302A] transition-colors"
              >
                Retry Connection
              </button>
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalPreviewEnabled(true);
                    onAuthenticated();
                  }}
                  className="w-full py-2.5 bg-[#F7F4EF] border border-[#777C68] text-[#493D36] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#E9DED3]/60 transition-colors"
                >
                  Enter Local Dev Preview (Sample Data)
                </button>
              )}
            </div>
          ) : !clerkEnabled || !authStatus.integrations.clerkConfigured ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-[#F7F4EF] border border-[#E9DED3]">
                <ShieldAlert className="w-5 h-5 text-[#8F4A43] shrink-0 mt-0.5" />
                <div className="text-sm leading-relaxed text-[#493D36]">
                  <p className="font-medium mb-1">
                    Clerk Authentication Required
                  </p>
                  <p className="text-[#6A5E56]">
                    Studio Admin requires both{' '}
                    <code className="text-[#493D36]">
                      VITE_CLERK_PUBLISHABLE_KEY
                    </code>{' '}
                    and{' '}
                    <code className="text-[#493D36]">CLERK_SECRET_KEY</code> to
                    be configured on Cloudflare Pages.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRetryStatus}
                className="w-full py-3 bg-[#493D36] text-white text-sm font-medium tracking-wide hover:bg-[#3A302A] transition-colors"
              >
                Retry Connection
              </button>
              {import.meta.env.DEV && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalPreviewEnabled(true);
                    onAuthenticated();
                  }}
                  className="w-full py-2.5 bg-[#F7F4EF] border border-[#777C68] text-[#493D36] text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#E9DED3]/60 transition-colors"
                >
                  Enter Local Dev Preview (Sample Data)
                </button>
              )}
            </div>
          ) : !isSignedIn || !user ? (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl text-[#493D36] mb-2">
                  Studio Admin Sign In
                </h2>
                <p className="text-sm text-[#6A5E56] leading-relaxed">
                  Sign in with an authorized Clerk account to manage orders,
                  catalog, payments, and team roles.
                </p>
              </div>

              <button
                type="button"
                onClick={() => openSignIn('/admin')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#493D36] text-white text-sm font-medium tracking-wide hover:bg-[#3A302A] transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In with Clerk</span>
              </button>
            </div>
          ) : canClaimWithClerk ? (
            <div className="space-y-5">
              <div className="p-4 bg-[#F7F4EF] border border-[#777C68]/40 space-y-3">
                <div className="flex items-center gap-2 text-[#493D36]">
                  <ShieldCheck className="w-4 h-4 text-[#777C68]" />
                  <p className="text-xs uppercase tracking-[0.16em] font-medium text-[#777C68]">
                    First-Time Owner Setup
                  </p>
                </div>
                <p className="text-sm text-[#493D36] leading-relaxed break-words">
                  No studio administrator has been assigned yet. Claim primary{' '}
                  <span className="font-medium">Super Admin</span> access with
                  your Clerk account ({user.email}).
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                  {errorMessage}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleClerkOwnerClaim}
                className="w-full py-3 px-4 bg-[#777C68] text-white text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#646957] transition-colors disabled:opacity-60 break-all"
              >
                {submitting
                  ? 'Activating Owner Access...'
                  : `Claim Super Admin (${user.email})`}
              </button>

              <button
                type="button"
                onClick={handleSwitchAccount}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 border border-[#E9DED3] text-xs uppercase tracking-[0.12em] text-[#6A5E56] hover:text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Switch Clerk Account</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl text-[#493D36] mb-2">
                  Admin Role Required
                </h2>
                <p className="text-sm text-[#6A5E56] leading-relaxed break-words">
                  Signed in as{' '}
                  <span className="font-medium text-[#493D36] break-all">
                    {user.email}
                  </span>
                  . Studio Admin access is restricted to accounts assigned an
                  Admin or Staff role in Team &amp; Roles (or listed in{' '}
                  <code className="text-[#493D36]">CLERK_ADMIN_EMAILS</code>).
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                  {errorMessage}
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleClerkAdminVerify}
                className="w-full py-3 bg-[#493D36] text-white text-sm font-medium tracking-wide hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Verifying Access...' : 'Verify Clerk Access'}
              </button>

              <button
                type="button"
                onClick={handleSwitchAccount}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 border border-[#E9DED3] text-xs uppercase tracking-[0.12em] text-[#6A5E56] hover:text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out &amp; Switch Account</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
