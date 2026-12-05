import { SignIn, SignUp, UserButton } from '@clerk/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, LogOut, Save, ShoppingBag } from 'lucide-react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import { BRAND_STORY_MEDIA, HERO_MEDIA } from '../data/sampleStorefrontData';
import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { AdminCustomer, AdminOrder } from '../types/admin';
import type { BranchId, BranchInfo, StorefrontRoute } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface ClerkAuthPageViewProps {
  mode: 'sign-in' | 'sign-up';
  onNavigate: (route: StorefrontRoute) => void;
}

const EMBEDDED_CLERK_ELEMENTS = {
  rootBox: 'w-full',
  cardBox: 'w-full shadow-none border-0 rounded-none bg-transparent',
  card: 'w-full shadow-none border-0 rounded-none bg-transparent p-0',
  footer: 'bg-transparent border-t border-[#E9DED3] pt-4 mt-4',
};

export function ClerkAuthPageView({
  mode,
  onNavigate,
}: ClerkAuthPageViewProps) {
  const { clerkEnabled, clerkLoading, isSignedIn } = useAppAuth();

  useEffect(() => {
    if (isSignedIn) {
      onNavigate('account');
    }
  }, [isSignedIn, onNavigate]);

  const isSignUp = mode === 'sign-up';
  const alternateRoute: StorefrontRoute = isSignUp ? 'sign-in' : 'sign-up';
  const editorialMedia = isSignUp ? BRAND_STORY_MEDIA : HERO_MEDIA;

  return (
    <section className="bg-[#F7F4EF] py-10 sm:py-14 lg:py-20 min-h-[78vh]">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Quiet Editorial Top Bar */}
        <div className="border-b border-[#E9DED3] pb-5 mb-10 lg:mb-14 flex flex-wrap items-center justify-between gap-4">
          <a
            href={ROUTE_REGISTRY.home.path}
            onClick={(e) => {
              if (shouldInterceptNavClick(e)) {
                e.preventDefault();
                onNavigate('home');
              }
            }}
            className="inline-flex items-center gap-2 text-[14px] text-[#493D36]/75 hover:text-[#493D36] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
            <span>Back to Storefront</span>
          </a>

          <div className="flex items-center gap-3 text-[13px] text-[#493D36]/75">
            <span>
              {isSignUp ? 'Already have a client account?' : "New to Maya's Flower Shop?"}
            </span>
            <a
              href={ROUTE_REGISTRY[alternateRoute].path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  onNavigate(alternateRoute);
                }
              }}
              className="text-[#493D36] font-medium uppercase tracking-[0.14em] text-[12px] border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap shrink-0"
            >
              {isSignUp ? 'Sign In' : 'Create Account'}
            </a>
          </div>
        </div>

        {/* Two-Column Editorial Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          {/* Left Column: Atelier Brand Narrative & Studio Photography */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div>
                <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
                  Maya&apos;s Client Studio
                </p>
                <h1 className="font-serif text-[40px] sm:text-[48px] lg:text-[54px] font-normal leading-[1.08] text-[#493D36] mb-4">
                  {isSignUp
                    ? 'Join Our Batangas Floral Studio.'
                    : "Welcome Back to Maya's."}
                </h1>
                <p className="text-[15px] sm:text-[16px] leading-[1.75] text-[#493D36]/80 max-w-xl">
                  {isSignUp
                    ? 'Create your client profile to save your preferred Calaca or Lemery studio, keep recipient details ready, and follow every bouquet from our studio worktable to their door.'
                    : 'Sign in to revisit your saved Batangas studio branch, recipient delivery notes, and seasonal arrangement order history.'}
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#E9DED3]">
                <div>
                  <dt className="text-[11px] tracking-[0.18em] uppercase text-[#777C68] mb-1">
                    Studio Branches
                  </dt>
                  <dd className="text-[14px] leading-[1.55] text-[#493D36]/85">
                    Calaca &amp; Lemery, Batangas
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] tracking-[0.18em] uppercase text-[#777C68] mb-1">
                    Recipient Book
                  </dt>
                  <dd className="text-[14px] leading-[1.55] text-[#493D36]/85">
                    Saved delivery &amp; card preferences
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] tracking-[0.18em] uppercase text-[#777C68] mb-1">
                    Order Tracking
                  </dt>
                  <dd className="text-[14px] leading-[1.55] text-[#493D36]/85">
                    Live studio arrangement updates
                  </dd>
                </div>
              </dl>
            </div>

            <figure className="space-y-2.5">
              <div className="aspect-[16/10] overflow-hidden border border-[#E9DED3] bg-[#E9DED3]">
                <EditorialImage
                  src={editorialMedia.imageSrc}
                  alt={editorialMedia.imageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
              <figcaption className="text-[12px] text-[#6A5E56] flex flex-wrap items-center gap-2">
                <span>Calaca Studio</span>
                <span aria-hidden="true">·</span>
                <span>Lemery Studio</span>
                <span aria-hidden="true">·</span>
                <span>Hand-Tied Daily, 8:00 AM – 7:00 PM</span>
              </figcaption>
            </figure>
          </div>

          {/* Right Column: Architectural Clerk Auth Frame */}
          <div className="lg:col-span-6 flex">
            <div className="w-full bg-[#FFFFFF] border border-[#E9DED3] p-6 sm:p-10 lg:p-12 flex flex-col justify-center">
              {clerkLoading ? (
                <div className="w-full max-w-[420px] mx-auto space-y-4 py-6">
                  <div className="h-7 w-1/2 bg-[#E9DED3]/60 animate-pulse" />
                  <div className="h-4 w-3/4 bg-[#E9DED3]/40 animate-pulse" />
                  <div className="h-11 bg-[#F7F4EF] animate-pulse mt-4" />
                  <div className="h-11 bg-[#F7F4EF] animate-pulse" />
                  <div className="h-11 bg-[#E9DED3]/60 animate-pulse" />
                </div>
              ) : !clerkEnabled ? (
                <div className="w-full max-w-[420px] mx-auto py-6 space-y-4">
                  <p className="text-[11px] tracking-[0.2em] uppercase text-[#777C68]">
                    Authentication Pending
                  </p>
                  <h2 className="font-serif text-[30px] font-normal text-[#493D36] leading-tight">
                    Clerk Public Key Required
                  </h2>
                  <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
                    Configure{' '}
                    <code className="text-[#493D36]">
                      VITE_CLERK_PUBLISHABLE_KEY
                    </code>{' '}
                    in Cloudflare Pages environment variables and redeploy to
                    activate client registration.
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-[420px] mx-auto">
                  <div className="pb-5 mb-6 border-b border-[#E9DED3]">
                    <p className="text-[11px] tracking-[0.2em] uppercase text-[#777C68] mb-1">
                      {isSignUp ? 'Client Registration' : 'Member Access'}
                    </p>
                    <p className="text-[14px] text-[#493D36]/75">
                      {isSignUp
                        ? 'Create your account below using Google or your email address.'
                        : 'Sign in below to access your Batangas client studio.'}
                    </p>
                  </div>

                  {isSignUp ? (
                    <SignUp
                      routing="path"
                      path="/sign-up"
                      signInUrl="/sign-in"
                      forceRedirectUrl="/account"
                      appearance={{ elements: EMBEDDED_CLERK_ELEMENTS }}
                    />
                  ) : (
                    <SignIn
                      routing="path"
                      path="/sign-in"
                      signUpUrl="/sign-up"
                      forceRedirectUrl="/account"
                      appearance={{ elements: EMBEDDED_CLERK_ELEMENTS }}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface CustomerAccountViewProps {
  branches: BranchInfo[];
  selectedBranchId: BranchId;
  onSelectBranch: (id: BranchId) => void;
  onNavigate: (route: StorefrontRoute) => void;
}

function formatPhpCentavos(centavos: number): string {
  return `₱${((centavos || 0) / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function CustomerAccountView({
  branches,
  selectedBranchId,
  onSelectBranch,
  onNavigate,
}: CustomerAccountViewProps) {
  const { clerkEnabled, isLoaded, isSignedIn, user, getToken, signOut } =
    useAppAuth();

  const [customer, setCustomer] = useState<AdminCustomer | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredBranchId, setPreferredBranchId] =
    useState<BranchId>(selectedBranchId);
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const loadAccount = useCallback(async () => {
    if (!isSignedIn) return;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/customer/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const ct = res.headers.get('Content-Type') ?? '';
      if (!ct.toLowerCase().includes('application/json')) {
        setError(
          'Customer portal sync requires Cloudflare Pages Functions & D1.'
        );
        return;
      }
      const data = (await res.json()) as {
        customer?: AdminCustomer;
        orders?: AdminOrder[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to load your studio profile.');
        return;
      }
      if (data.customer) {
        setCustomer(data.customer);
        setName(data.customer.name);
        setPhone(data.customer.phone ?? '');
        const branch =
          data.customer.preferredBranchId ?? selectedBranchId;
        setPreferredBranchId(branch);
        onSelectBranch(branch);
        setAddress(data.customer.address ?? '');
      }
      setOrders(data.orders ?? []);
    } catch {
      setError('Unable to reach Maya’s Flower Shop account service.');
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, getToken, selectedBranchId, onSelectBranch]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      loadAccount();
    }
  }, [isLoaded, isSignedIn, loadAccount]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch('/api/customer/me', {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          preferredBranchId,
          address: address.trim(),
        }),
      });
      const data = (await res.json()) as {
        customer?: AdminCustomer;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || 'Unable to update your profile.');
        return;
      }
      if (data.customer) {
        setCustomer(data.customer);
        onSelectBranch(preferredBranchId);
      }
      setSavedNotice('Your studio profile has been updated.');
    } catch {
      setError('Unable to save your studio profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!isLoaded) {
    return (
      <section className="bg-[#F7F4EF] py-20 min-h-[70vh]">
        <div className="max-w-3xl mx-auto px-6">
          <div className="h-48 bg-white border border-[#E9DED3] animate-pulse" />
        </div>
      </section>
    );
  }

  if (!isSignedIn) {
    return (
      <section className="bg-[#F7F4EF] py-20 min-h-[70vh]">
        <div className="max-w-xl mx-auto px-6 text-center bg-white border border-[#E9DED3] p-10">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Client Studio
          </p>
          <h1 className="font-serif text-[38px] text-[#493D36] mb-3">
            Your Floral Account
          </h1>
          <p className="text-[16px] leading-[1.7] text-[#493D36]/75 mb-8">
            Create an account or sign in to save your preferred Batangas branch
            and follow your arrangement orders.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <a
              href={ROUTE_REGISTRY['sign-up'].path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  onNavigate('sign-up');
                }
              }}
              className="px-6 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
            >
              Create Account
            </a>
            <a
              href={ROUTE_REGISTRY['sign-in'].path}
              onClick={(e) => {
                if (shouldInterceptNavClick(e)) {
                  e.preventDefault();
                  onNavigate('sign-in');
                }
              }}
              className="px-6 py-3 border border-[#493D36] text-[#493D36] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#493D36] hover:text-[#F7F4EF] transition-colors"
            >
              Sign In
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[#F7F4EF] py-16 sm:py-20 min-h-[75vh]">
      <div className="max-w-[1120px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
        <div className="border-b border-[#E9DED3] pb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-2">
              Client Account
            </p>
            <h1 className="font-serif text-[38px] sm:text-[46px] font-normal leading-[1.1] text-[#493D36]">
              Welcome, {customer?.name || user?.firstName || 'Valued Client'}
            </h1>
            <p className="text-[15px] text-[#493D36]/75 mt-1">{user?.email}</p>
          </div>
          <div className="flex items-center gap-4">
            {clerkEnabled && <UserButton />}
            <button
              type="button"
              onClick={async () => {
                await signOut();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 border border-[#E9DED3] bg-white text-[13px] tracking-[0.12em] uppercase text-[#493D36] hover:border-[#493D36] transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-sm text-[#8F4A43]">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="p-4 bg-[#F2F5EE] border border-[#C6CEBA] text-sm text-[#493D36] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#777C68]" />
            <span>{savedNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Client Details Form */}
          <div className="lg:col-span-5 bg-white border border-[#E9DED3] p-6 sm:p-8">
            <h2 className="font-serif text-[28px] text-[#493D36] mb-1">
              Delivery &amp; Branch Profile
            </h2>
            <p className="text-[14px] text-[#493D36]/70 mb-6">
              Synced with your Maya&apos;s Flower Shop client record.
            </p>

            {loading && !customer ? (
              <div className="space-y-3">
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                    Preferred Batangas Branch
                  </label>
                  <select
                    value={preferredBranchId}
                    onChange={(e) =>
                      setPreferredBranchId(e.target.value as BranchId)
                    }
                    className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1.5">
                    Default Delivery Address
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, Barangay, Municipality, Batangas"
                    className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Customer Order History */}
          <div className="lg:col-span-7 bg-white border border-[#E9DED3] p-6 sm:p-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-serif text-[28px] text-[#493D36]">
                  Your Floral Orders
                </h2>
                <p className="text-[14px] text-[#493D36]/70">
                  Orders placed using {user?.email}.
                </p>
              </div>
              <a
                href={ROUTE_REGISTRY.shop.path}
                onClick={(e) => {
                  if (shouldInterceptNavClick(e)) {
                    e.preventDefault();
                    onNavigate('shop');
                  }
                }}
                className="text-[13px] tracking-[0.12em] uppercase text-[#493D36] border-b border-[#493D36]/40 pb-0.5 hover:text-[#777C68]"
              >
                Shop Blooms
              </a>
            </div>

            {loading ? (
              <div className="space-y-3">
                <div className="h-16 bg-[#F7F4EF] animate-pulse" />
                <div className="h-16 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : orders.length === 0 ? (
              <div className="py-12 text-center border border-[#E9DED3] bg-[#F7F4EF]/50 px-6">
                <ShoppingBag className="w-7 h-7 text-[#C9AFA3] mx-auto mb-3" />
                <p className="font-serif text-2xl text-[#493D36] mb-1">
                  No studio orders linked yet
                </p>
                <p className="text-[14px] text-[#493D36]/75 mb-5">
                  Browse our seasonal arrangements or message our Calaca or
                  Lemery studios for bespoke florals.
                </p>
                <a
                  href={ROUTE_REGISTRY.shop.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('shop');
                    }
                  }}
                  className="inline-block px-5 py-2.5 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.14em] uppercase"
                >
                  Explore Arrangements
                </a>
              </div>
            ) : (
              <div className="divide-y divide-[#E9DED3] border border-[#E9DED3]">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <p className="font-medium tabular-nums text-[#493D36]">
                        {order.receiptNumber}
                      </p>
                      <p className="text-xs text-[#6A5E56]">
                        For {order.recipientName} · {order.fulfillmentType} (
                        {order.scheduledDate})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-medium tabular-nums text-[#493D36]">
                        {formatPhpCentavos(order.totalCentavos)}
                      </p>
                      <p className="text-xs uppercase tracking-[0.1em] text-[#777C68]">
                        {order.orderStatus.replace(/_/g, ' ')}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
