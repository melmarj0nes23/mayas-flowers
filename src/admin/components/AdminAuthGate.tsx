import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  KeyRound,
  LockKeyhole,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useAppAuth } from '../../auth/ClerkAuthContext';
import type { AdminAuthStatus } from '../../types/admin';
import {
  adminApi,
  setAdminToken,
  setAdminTokenResolver,
} from '../api/adminClient';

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
  const { isSignedIn, user, getToken } = useAppAuth();
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isClaimFlow = Boolean(authStatus?.needsInitialClaim);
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

  const handleClerkAdminSignIn = async () => {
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
          `Your Clerk account (${user?.email ?? 'signed-in user'}) does not have an Admin or Staff role yet. Sign in with the studio passcode and promote this email under Team & Roles, or add it to CLERK_ADMIN_EMAILS in Cloudflare Pages.`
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (passcode.trim().length < 8) {
      setErrorMessage('Passcode must be at least 8 characters long.');
      return;
    }
    if (isClaimFlow && passcode !== confirmPasscode) {
      setErrorMessage('Passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = isClaimFlow
        ? await adminApi.claimAdminPasscode(passcode)
        : await adminApi.login(passcode);
      setAdminToken(result.token);
      setPasscode('');
      setConfirmPasscode('');
      onAuthenticated();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#493D36] flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-md mx-auto">
        <button
          type="button"
          onClick={onExitToStorefront}
          className="inline-flex items-center gap-2 text-sm text-[#6A5E56] hover:text-[#493D36] mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Storefront</span>
        </button>

        <div className="bg-white border border-[#E9DED3] p-8 md:p-10">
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
            </div>
          ) : (
            <div className="space-y-6">
              {canClaimWithClerk && (
                <div className="p-4 bg-[#F7F4EF] border border-[#777C68]/40 space-y-3">
                  <div className="flex items-center gap-2 text-[#493D36]">
                    <ShieldCheck className="w-4 h-4 text-[#777C68]" />
                    <p className="text-xs uppercase tracking-[0.16em] font-medium text-[#777C68]">
                      First-Time Owner Setup
                    </p>
                  </div>
                  <p className="text-sm text-[#493D36] leading-relaxed">
                    No studio administrator has been assigned yet. Claim primary{' '}
                    <span className="font-medium">Super Admin</span> access with
                    your signed-in Clerk account ({user?.email}).
                  </p>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleClerkOwnerClaim}
                    className="w-full py-2.5 bg-[#777C68] text-white text-xs uppercase tracking-[0.14em] font-medium hover:bg-[#646957] transition-colors disabled:opacity-60"
                  >
                    {submitting
                      ? 'Activating Owner Access...'
                      : `Claim Super Admin (${user?.email})`}
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    {isClaimFlow ? (
                      <KeyRound className="w-4 h-4 text-[#777C68]" />
                    ) : (
                      <LockKeyhole className="w-4 h-4 text-[#777C68]" />
                    )}
                    <h2 className="font-serif text-2xl text-[#493D36]">
                      {isClaimFlow
                        ? 'Initialize Studio Passcode'
                        : 'Admin Sign In'}
                    </h2>
                  </div>
                  <p className="text-sm text-[#6A5E56] leading-relaxed">
                    {isClaimFlow
                      ? 'Or set a primary studio admin passcode (minimum 8 characters) to secure your D1 dashboard.'
                      : 'Sign in with your Clerk admin account or studio passcode to manage orders, catalog, payments, and team roles.'}
                  </p>
                </div>

                {errorMessage && (
                  <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
                    {errorMessage}
                  </div>
                )}

                <div>
                  <label className="block text-xs uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                    Studio Passcode
                  </label>
                  <input
                    type="password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete={isClaimFlow ? 'new-password' : 'current-password'}
                    required
                    className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] text-sm focus:outline-none focus:border-[#777C68]"
                  />
                </div>

                {isClaimFlow && (
                  <div>
                    <label className="block text-xs uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                      Confirm Passcode
                    </label>
                    <input
                      type="password"
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Repeat studio passcode"
                      autoComplete="new-password"
                      required
                      className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] text-sm focus:outline-none focus:border-[#777C68]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#493D36] text-white text-sm font-medium tracking-wide hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
                >
                  {submitting
                    ? 'Verifying...'
                    : isClaimFlow
                      ? 'Save Passcode & Enter Studio'
                      : 'Sign In to Studio Admin'}
                </button>

                {isSignedIn && user && !canClaimWithClerk && (
                  <div className="pt-3 border-t border-[#E9DED3]">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleClerkAdminSignIn}
                      className="w-full py-2.5 border border-[#E9DED3] bg-[#F7F4EF] text-[#493D36] text-xs uppercase tracking-[0.12em] font-medium hover:border-[#493D36] transition-colors disabled:opacity-60"
                    >
                      Use Clerk Account ({user.email})
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
