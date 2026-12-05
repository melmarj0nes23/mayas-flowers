import { SignIn, SignUp, UserButton } from '@clerk/react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  LogOut,
  MessageSquare,
  Minus,
  Plus,
  Save,
  Send,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import {
  BRAND_STORY_MEDIA,
  HERO_MEDIA,
  formatPhp,
  formatProductPrice,
} from '../data/sampleStorefrontData';
import { ROUTE_REGISTRY, shouldInterceptNavClick } from '../routing/routes';
import type { AdminCustomer, AdminInquiry, AdminOrder } from '../types/admin';
import type {
  BagItem,
  BranchId,
  BranchInfo,
  StorefrontRoute,
} from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface ClerkAuthPageViewProps {
  mode: 'sign-in' | 'sign-up';
  onNavigate: (route: StorefrontRoute) => void;
}

const EMBEDDED_CLERK_ELEMENTS = {
  rootBox: 'w-full',
  cardBox: 'w-full shadow-none border-0 rounded-none bg-transparent',
  card: 'w-full shadow-none border-0 rounded-none bg-transparent p-0 gap-6 items-stretch',
  header: 'w-full text-left items-start gap-1.5',
  headerTitle:
    'font-serif text-[32px] font-normal text-[#493D36] tracking-[-0.01em] leading-[1.12] text-left',
  headerSubtitle: 'text-[14px] text-[#493D36]/75 leading-relaxed text-left',
  footer: 'bg-transparent border-t border-[#E9DED3] pt-4 mt-2 items-start text-left',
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
    <section className="bg-[#F7F4EF] pt-6 pb-12 sm:pt-8 sm:pb-16 lg:pt-10 lg:pb-20 min-h-[78vh]">
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        {/* Quiet Editorial Top Bar */}
        <div className="border-b border-[#E9DED3] pb-4 mb-6 sm:mb-8 lg:mb-10 flex flex-wrap items-center justify-between gap-4">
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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#493D36]/75">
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

        {/* Mobile: Intro -> Form -> Studio Branches & Photo | Desktop: Left(Intro + Branches + Photo) & Right(Form bottom-aligned to image) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-x-14 lg:gap-y-8 items-start">
          {/* Intro Copy */}
          <div className="order-1 lg:col-span-6 lg:col-start-1 lg:row-start-1">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              Maya&apos;s Client Studio
            </p>
            <h1 className="font-serif text-[34px] sm:text-[46px] lg:text-[54px] font-normal leading-[1.08] text-[#493D36] mb-4">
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

          {/* Studio Branches Metadata & Editorial Photograph (below form on mobile, bottom-left on desktop) */}
          <div className="order-3 lg:order-none lg:col-span-6 lg:col-start-1 lg:row-start-2 flex flex-col gap-8">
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

          {/* Architectural Clerk Auth Frame (above Studio Branches on mobile, aligned down to image bottom line on desktop) */}
          <div className="order-2 lg:order-none lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:row-span-2 lg:self-end lg:mb-[28px]">
            <div className="maya-auth-card w-full bg-[#FFFFFF] border border-[#E9DED3] p-5 sm:p-8 lg:p-12 overflow-x-hidden">
              {clerkLoading ? (
                <div className="w-full space-y-4 py-4">
                  <div className="h-7 w-1/2 bg-[#E9DED3]/60 animate-pulse" />
                  <div className="h-4 w-3/4 bg-[#E9DED3]/40 animate-pulse" />
                  <div className="h-11 bg-[#F7F4EF] animate-pulse mt-4" />
                  <div className="h-11 bg-[#F7F4EF] animate-pulse" />
                  <div className="h-11 bg-[#E9DED3]/60 animate-pulse" />
                </div>
              ) : !clerkEnabled ? (
                <div className="w-full py-4 space-y-4">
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
                <div className="w-full">
                  <p className="text-[11px] tracking-[0.2em] uppercase text-[#777C68] mb-2">
                    {isSignUp ? 'Client Registration' : 'Member Access'}
                  </p>

                  {isSignUp ? (
                    <SignUp
                      routing="path"
                      path="/sign-up"
                      signInUrl="/sign-in"
                      forceRedirectUrl="/account"
                      appearance={{
                        options: { elevation: 'flush' },
                        elements: EMBEDDED_CLERK_ELEMENTS,
                      }}
                    />
                  ) : (
                    <SignIn
                      routing="path"
                      path="/sign-in"
                      signUpUrl="/sign-up"
                      forceRedirectUrl="/account"
                      appearance={{
                        options: { elevation: 'flush' },
                        elements: EMBEDDED_CLERK_ELEMENTS,
                      }}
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
  onTrackOrder?: (receiptNumber: string) => void;
  bagItems: BagItem[];
  onUpdateBagQuantity: (productId: string, delta: number) => void;
  onRemoveBagItem: (productId: string) => void;
  onOpenBag: () => void;
  inquiryRefreshKey?: number;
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
  onTrackOrder,
  bagItems,
  onUpdateBagQuantity,
  onRemoveBagItem,
  onOpenBag,
  inquiryRefreshKey = 0,
}: CustomerAccountViewProps) {
  const { clerkEnabled, isLoaded, isSignedIn, user, getToken, signOut } =
    useAppAuth();

  const [customer, setCustomer] = useState<AdminCustomer | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredBranchId, setPreferredBranchId] =
    useState<BranchId>(selectedBranchId);
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const onSelectBranchRef = useRef(onSelectBranch);
  onSelectBranchRef.current = onSelectBranch;
  const selectedBranchRef = useRef(selectedBranchId);
  selectedBranchRef.current = selectedBranchId;

  useEffect(() => {
    setPreferredBranchId(selectedBranchId);
  }, [selectedBranchId]);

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
        inquiries?: AdminInquiry[];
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
          data.customer.preferredBranchId ?? selectedBranchRef.current;
        setPreferredBranchId(branch);
        onSelectBranchRef.current(branch);
        setAddress(data.customer.address ?? '');
      }
      setOrders(data.orders ?? []);
      setInquiries(data.inquiries ?? []);
    } catch {
      setError('Unable to reach Maya’s Flower Shop account service.');
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, getToken]);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      loadAccount();
    }
  }, [isLoaded, isSignedIn, inquiryRefreshKey, loadAccount]);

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
      <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 min-h-[70vh]">
        <div className="max-w-3xl mx-auto px-6">
          <div className="h-48 bg-white border border-[#E9DED3] animate-pulse" />
        </div>
      </section>
    );
  }

  if (!isSignedIn) {
    return (
      <section className="bg-[#F7F4EF] pt-10 pb-16 sm:pt-12 sm:pb-20 min-h-[70vh]">
        <div className="max-w-xl mx-auto px-4 sm:px-6">
          <div className="text-center bg-white border border-[#E9DED3] p-6 sm:p-10">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              Client Studio
            </p>
            <h1 className="font-serif text-[32px] sm:text-[38px] text-[#493D36] mb-3">
              Your Floral Account
            </h1>
            <p className="text-[15px] sm:text-[16px] leading-[1.7] text-[#493D36]/75 mb-8">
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
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 min-h-[75vh]">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 space-y-8">
        <div className="border-b border-[#E9DED3] pb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-2">
              Client Account
            </p>
            <h1 className="font-serif text-[32px] sm:text-[42px] lg:text-[46px] font-normal leading-[1.1] text-[#493D36] break-words">
              Welcome, {customer?.name || user?.firstName || 'Valued Client'}
            </h1>
            <p className="text-[15px] text-[#493D36]/75 mt-1 break-all">{user?.email}</p>
          </div>
          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1 sm:pt-0">
            {clerkEnabled && (
              <div className="shrink-0 flex items-center">
                <UserButton />
              </div>
            )}
            <button
              type="button"
              onClick={async () => {
                await signOut();
                onNavigate('home');
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#E9DED3] bg-white text-[13px] tracking-[0.12em] uppercase text-[#493D36] hover:border-[#493D36] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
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

        {/* Row 1: Delivery & Branch Profile + Your Floral Orders (buttons aligned horizontally) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Client Details Form */}
          <div className="lg:col-span-5 bg-white border border-[#E9DED3] p-6 sm:p-8 flex flex-col">
            <h2 className="font-serif text-[28px] text-[#493D36] mb-1">
              Delivery &amp; Branch Profile
            </h2>
            <p className="text-[14px] text-[#493D36]/70 mb-6">
              Synced with your Maya&apos;s Flower Shop client record.
            </p>

            {loading && !customer ? (
              <div className="space-y-3 flex-1">
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
                <div className="h-10 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : (
              <form
                onSubmit={handleSaveProfile}
                className="flex-1 flex flex-col justify-between gap-4 text-sm"
              >
                <div className="space-y-4">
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
                </div>
                <div className="pt-1 lg:pb-6">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Customer Order History */}
          <div className="lg:col-span-7 bg-white border border-[#E9DED3] p-6 sm:p-8 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <div className="min-w-0">
                <h2 className="font-serif text-[26px] sm:text-[28px] text-[#493D36]">
                  Your Floral Orders
                </h2>
                <p className="text-[14px] text-[#493D36]/70 break-all">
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
                className="text-[13px] tracking-[0.12em] uppercase text-[#493D36] border-b border-[#493D36]/40 pb-0.5 hover:text-[#777C68] whitespace-nowrap shrink-0"
              >
                Shop Blooms
              </a>
            </div>

            {loading ? (
              <div className="space-y-3 flex-1">
                <div className="h-16 bg-[#F7F4EF] animate-pulse" />
                <div className="h-16 bg-[#F7F4EF] animate-pulse" />
              </div>
            ) : orders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-between text-center border border-[#E9DED3] bg-[#F7F4EF]/50 px-6 pt-10 pb-6">
                <div className="my-auto max-w-sm">
                  <ShoppingBag className="w-7 h-7 text-[#C9AFA3] mx-auto mb-3" />
                  <p className="font-serif text-2xl text-[#493D36] mb-1">
                    No studio orders linked yet
                  </p>
                  <p className="text-[14px] text-[#493D36]/75">
                    Browse our seasonal arrangements or message our Calaca or
                    Lemery studios for bespoke florals.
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
                  className="mt-6 inline-flex items-center justify-center px-6 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                >
                  Explore Arrangements
                </a>
              </div>
            ) : (
              <div className="divide-y divide-[#E9DED3] border border-[#E9DED3]">
                {orders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium tabular-nums text-[#493D36] break-all">
                        {order.receiptNumber}
                      </p>
                      <p className="text-xs text-[#6A5E56]">
                        {order.recipientName ? `For ${order.recipientName} · ` : ''}
                        {order.fulfillmentType === 'walk_in'
                          ? 'Walk-in'
                          : order.fulfillmentType === 'pickup'
                            ? 'Branch Pickup'
                            : 'Delivery'}
                        {order.scheduledDate ? ` (${order.scheduledDate})` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:flex-col sm:items-end sm:text-right gap-1.5 sm:gap-1 pt-1 sm:pt-0 border-t border-[#E9DED3]/60 sm:border-t-0">
                      <p className="font-medium tabular-nums text-[#493D36]">
                        {formatPhpCentavos(order.totalCentavos)}
                      </p>
                      <div className="flex items-center gap-3">
                        <span className="text-xs uppercase tracking-[0.1em] text-[#777C68]">
                          {order.orderStatus.replace(/_/g, ' ')}
                        </span>
                        {onTrackOrder && (
                          <button
                            type="button"
                            onClick={() => onTrackOrder(order.receiptNumber)}
                            className="text-[11px] uppercase tracking-[0.12em] text-[#493D36] border-b border-[#493D36]/40 hover:border-[#493D36] hover:text-[#777C68] transition-colors"
                          >
                            Track
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Synced Bag & Studio Inquiries */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Synced Bag Selection */}
          <div className="lg:col-span-6 bg-white border border-[#E9DED3] p-6 sm:p-8 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-serif text-[28px] text-[#493D36]">
                  Your Saved Bag
                </h2>
                <p className="text-[14px] text-[#493D36]/70">
                  Synced automatically with the shopping bag icon across sessions.
                </p>
              </div>
              {bagItems.length > 0 && (
                <button
                  type="button"
                  onClick={onOpenBag}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#493D36] text-[#F7F4EF] text-[12px] tracking-[0.14em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Contact Studio About Bag</span>
                </button>
              )}
            </div>

            {bagItems.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center border border-[#E9DED3] bg-[#F7F4EF]/50 px-6">
                <p className="text-[14px] text-[#493D36]/75 mb-4">
                  Your curated bag is currently empty.
                </p>
                <a
                  href={ROUTE_REGISTRY.shop.path}
                  onClick={(e) => {
                    if (shouldInterceptNavClick(e)) {
                      e.preventDefault();
                      onNavigate('shop');
                    }
                  }}
                  className="inline-block px-5 py-2 border border-[#493D36] text-[#493D36] text-[12px] tracking-[0.14em] uppercase hover:bg-[#493D36] hover:text-[#F7F4EF] transition-colors"
                >
                  Browse Arrangements
                </a>
              </div>
            ) : (
              <div className="space-y-4">
                <ul className="divide-y divide-[#E9DED3] border border-[#E9DED3]">
                  {bagItems.map(({ product, quantity }) => (
                    <li
                      key={product.id}
                      className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-16 h-16 shrink-0 bg-[#E9DED3]/40 border border-[#E9DED3] overflow-hidden">
                          <EditorialImage
                            src={product.imageSrc}
                            alt={product.imageAlt}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-serif text-[20px] text-[#493D36] leading-tight truncate">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#6A5E56] mt-0.5 tabular-nums">
                            {product.pricePhp > 0
                              ? `${formatPhp(product.pricePhp)} each`
                              : 'Inquire Now'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                        <div className="inline-flex items-center border border-[#E9DED3] bg-[#F7F4EF] shrink-0">
                          <button
                            type="button"
                            onClick={() => onUpdateBagQuantity(product.id, -1)}
                            aria-label={`Decrease quantity of ${product.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center text-[#493D36] hover:bg-white transition-colors"
                          >
                            <Minus className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span className="w-7 text-center text-xs tabular-nums text-[#493D36]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateBagQuantity(product.id, 1)}
                            aria-label={`Increase quantity of ${product.name}`}
                            className="w-7 h-7 inline-flex items-center justify-center text-[#493D36] hover:bg-white transition-colors"
                          >
                            <Plus className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-medium tabular-nums text-[#493D36] sm:min-w-[78px] text-right">
                            {product.pricePhp > 0
                              ? formatPhp(product.pricePhp * quantity)
                              : 'Inquire Now'}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveBagItem(product.id)}
                            aria-label={`Remove ${product.name}`}
                            className="p-1.5 text-[#6A5E56] hover:text-[#8F4A43] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm pt-1">
                  <span className="text-[#6A5E56]">Estimated Bag Subtotal</span>
                  <span className="font-medium tabular-nums text-[#493D36] text-base">
                    {(() => {
                      const subtotal = bagItems.reduce(
                        (sum, item) => sum + item.product.pricePhp * item.quantity,
                        0
                      );
                      const hasInquiryItem = bagItems.some(
                        (item) => item.product.pricePhp <= 0
                      );
                      if (subtotal <= 0) return 'Inquire Now';
                      return hasInquiryItem
                        ? `${formatPhp(subtotal)} + Custom Quote`
                        : formatProductPrice(subtotal);
                    })()}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Customer Studio Inquiries */}
          <div className="lg:col-span-6 bg-white border border-[#E9DED3] p-6 sm:p-8 flex flex-col">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="font-serif text-[28px] text-[#493D36]">
                  Your Studio Inquiries
                </h2>
                <p className="text-[14px] text-[#493D36]/70">
                  Bag reservations and messages sent to our Batangas florists.
                </p>
              </div>
              <MessageSquare className="w-5 h-5 text-[#777C68] shrink-0" aria-hidden="true" />
            </div>

            {loading ? (
              <div className="flex-1 min-h-24 bg-[#F7F4EF] animate-pulse" />
            ) : inquiries.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-8 text-center border border-[#E9DED3] bg-[#F7F4EF]/50 px-6 text-[14px] text-[#493D36]/75">
                No studio inquiries sent under {user?.email} yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E9DED3] border border-[#E9DED3]">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="p-4 space-y-1.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-medium text-[#493D36] capitalize">
                        {inq.branchId} Studio
                        {inq.occasion ? ` · ${inq.occasion}` : ''}
                      </p>
                      <span className="text-xs uppercase tracking-[0.1em] text-[#777C68]">
                        {inq.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    {inq.preferredDate && (
                      <p className="text-xs text-[#6A5E56]">
                        Preferred date: {inq.preferredDate}
                      </p>
                    )}
                    <p className="text-xs text-[#493D36]/80 whitespace-pre-line break-words">
                      {inq.message}
                    </p>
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
