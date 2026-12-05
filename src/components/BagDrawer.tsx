import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  MessageSquare,
  Minus,
  Phone,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import { formatPhp, formatProductPrice } from '../data/sampleStorefrontData';
import type { BagItem, BranchInfo } from '../types/storefront';
import { EditorialImage } from './EditorialImage';
import {
  buildSubmittedInquiryNotes,
  formatInquiryFulfillmentLabel,
  getInquiryNotesTemplate,
  switchInquiryNotesTemplate,
  type InquiryFulfillmentOption,
} from '../utils/inquiryNotesTemplate';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface BagDrawerProps {
  open: boolean;
  initialView?: 'bag' | 'inquiry';
  items: BagItem[];
  selectedBranch: BranchInfo;
  defaultPhone?: string;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onInquireStudio: () => void;
  onInquirySubmitted?: () => void;
}

const OCCASION_OPTIONS = [
  'Bouquet Reservation',
  'Birthday',
  'Anniversary',
  'Wedding',
  'Just Because',
  'Sympathy',
  'Custom / Event',
];

function normalizePhoneForUri(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('09') && cleaned.length === 11) {
    return `+63${cleaned.slice(1)}`;
  }
  return cleaned;
}

function extractFacebookRecipient(facebookUrl: string): string | null {
  try {
    const parsed = new URL(facebookUrl);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);

    if (host === 'm.me' || host.endsWith('.m.me')) {
      return segments[0] ?? null;
    }
    if (host.includes('messenger.com') && segments[0] === 't' && segments[1]) {
      return segments[1];
    }
    const profileId = parsed.searchParams.get('id')?.trim();
    if (profileId) {
      return profileId;
    }
    if (segments[0] && segments[0] !== 'profile.php') {
      return segments[0];
    }
  } catch {
    return null;
  }
  return null;
}

function buildMessengerWebUrl(facebookUrl: string, text: string): string {
  const recipient = extractFacebookRecipient(facebookUrl);
  if (!recipient) return facebookUrl;
  return `https://www.messenger.com/t/${encodeURIComponent(recipient)}?text=${encodeURIComponent(text)}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand copy below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function BagDrawer({
  open,
  initialView = 'bag',
  items,
  selectedBranch,
  defaultPhone = '',
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onInquireStudio,
  onInquirySubmitted,
}: BagDrawerProps) {
  const { user } = useAppAuth();
  const [view, setView] = useState<'bag' | 'inquiry' | 'submitted'>('bag');

  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [fulfillmentOption, setFulfillmentOption] =
    useState<InquiryFulfillmentOption>('delivery');
  const [occasion, setOccasion] = useState('Bouquet Reservation');
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState(() =>
    getInquiryNotesTemplate('delivery')
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setView('bag');
      setSubmitError(null);
      return;
    }
    setView(initialView);
    if (user) {
      setCustomerName((prev) => prev || user.fullName || user.firstName || '');
      setEmail((prev) => prev || user.email || '');
    }
    if (defaultPhone) {
      setPhone((prev) => prev || defaultPhone);
    }
  }, [open, initialView, user, defaultPhone]);

  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.pricePhp * item.quantity,
    0
  );
  const hasInquiryItem = items.some((item) => item.product.pricePhp <= 0);
  const subtotalDisplay =
    subtotal <= 0
      ? items.length > 0
        ? 'Inquire Now'
        : formatPhp(0)
      : hasInquiryItem
        ? `${formatPhp(subtotal)} + Custom Quote`
        : formatPhp(subtotal);

  const handleOpenInquiryForm = () => {
    setSubmitError(null);
    setView('inquiry');
  };

  const handleSubmitInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedName = customerName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail.includes('@')) {
      setSubmitError('Please enter your name and a valid email address.');
      return;
    }
    if (!trimmedMessage && items.length === 0) {
      setSubmitError('Please add a short note about your floral inquiry.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId: selectedBranch.id,
          customerName: trimmedName,
          email: trimmedEmail,
          phone: phone.trim(),
          occasion,
          preferredDate,
          message: buildSubmittedInquiryNotes(fulfillmentOption, trimmedMessage),
          items: items.map(({ product, quantity }) => ({
            name: product.name,
            quantity,
            pricePhp: product.pricePhp,
          })),
        }),
      });

      const ct = response.headers.get('Content-Type') ?? '';
      if (!ct.toLowerCase().includes('application/json')) {
        throw new Error(
          `Inquiry submission requires Cloudflare Pages Functions. You can also call our ${selectedBranch.name} studio at ${selectedBranch.phone}.`
        );
      }

      const payload = (await response.json()) as {
        inquiryId?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to send studio inquiry.');
      }

      setSubmittedRef(payload.inquiryId?.slice(0, 8).toUpperCase() ?? null);
      setMessage(getInquiryNotesTemplate(fulfillmentOption));
      setView('submitted');
      onInquirySubmitted?.();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to send your inquiry right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const normalizedPhone = normalizePhoneForUri(selectedBranch.phone);

  const formattedInquiryMessage = (() => {
    const lines: string[] = [
      `Hello Maya's Flower Shop (${selectedBranch.name})!`,
      'I would like to send a floral inquiry:',
    ];

    if (items.length > 0) {
      lines.push('');
      lines.push('Selected Arrangements:');
      items.forEach(({ product, quantity }) => {
        const linePrice =
          product.pricePhp > 0
            ? formatPhp(product.pricePhp * quantity)
            : 'Inquire Now';
        lines.push(`- ${quantity} x ${product.name} (${linePrice})`);
      });
      lines.push(`Estimated Subtotal: ${subtotalDisplay}`);
    }

    const details: string[] = [];
    if (customerName.trim()) details.push(`Name: ${customerName.trim()}`);
    if (email.trim()) details.push(`Email: ${email.trim()}`);
    if (phone.trim()) details.push(`Mobile: ${phone.trim()}`);
    details.push(`Fulfillment: ${formatInquiryFulfillmentLabel(fulfillmentOption)}`);
    if (occasion.trim()) details.push(`Occasion: ${occasion.trim()}`);
    if (preferredDate.trim()) {
      details.push(`Preferred Date: ${preferredDate.trim()}`);
    }
    if (message.trim()) details.push(`Notes:\n${message.trim()}`);

    if (details.length > 0) {
      lines.push('');
      lines.push('Inquiry Details:');
      lines.push(...details);
    }

    return lines.join('\n');
  })();

  const isIosDevice =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  const isAndroidDevice =
    typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

  const smsHref = `sms:${normalizedPhone}${isIosDevice ? '&' : '?'}body=${encodeURIComponent(
    formattedInquiryMessage
  )}`;
  const messengerRecipient = extractFacebookRecipient(selectedBranch.facebookUrl);
  const messengerWebHref = buildMessengerWebUrl(
    selectedBranch.facebookUrl,
    formattedInquiryMessage
  );
  const messengerHref = (() => {
    if (!messengerRecipient) return messengerWebHref;
    const encodedRecipient = encodeURIComponent(messengerRecipient);
    if (isIosDevice) {
      return `fb-messenger://user-thread/${encodedRecipient}`;
    }
    if (isAndroidDevice) {
      return `intent://user/${encodedRecipient}#Intent;scheme=fb-messenger;package=com.facebook.orca;S.browser_fallback_url=${encodeURIComponent(
        messengerWebHref
      )};end`;
    }
    return messengerWebHref;
  })();

  const handleCopyBeforeText = () => {
    void copyTextToClipboard(formattedInquiryMessage);
  };

  const handleMessengerClick = () => {
    void copyTextToClipboard(formattedInquiryMessage);

    if (isIosDevice && messengerRecipient) {
      let appSwitched = false;
      const cleanup = () => {
        appSwitched = true;
        window.clearTimeout(fallbackTimer);
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide);
        window.removeEventListener('blur', onHide);
      };
      const onHide = () => {
        if (document.hidden || document.visibilityState === 'hidden') {
          cleanup();
        } else {
          cleanup();
        }
      };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onHide);
      window.addEventListener('blur', onHide);

      const fallbackTimer = window.setTimeout(() => {
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide);
        window.removeEventListener('blur', onHide);
        if (!appSwitched && !document.hidden) {
          window.location.href = messengerWebHref;
        }
      }, 1500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={view === 'bag' ? 'Shopping bag' : 'Studio inquiry'}
      className="fixed inset-0 z-50 flex justify-end bg-[#493D36]/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-md h-dvh bg-[#F7F4EF] border-l border-[#E9DED3] flex flex-col justify-between overflow-x-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-5 border-b border-[#E9DED3] flex items-center justify-between">
          <div className="min-w-0">
            {view === 'inquiry' ? (
              <button
                type="button"
                onClick={() => setView('bag')}
                className="inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.14em] text-[#777C68] hover:text-[#493D36] mb-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Bag</span>
              </button>
            ) : null}
            <h2 className="font-serif text-[28px] font-normal text-[#493D36] leading-none">
              {view === 'bag'
                ? 'Your Bag'
                : view === 'inquiry'
                  ? 'Contact Studio'
                  : 'Inquiry Sent'}
            </h2>
            <p className="text-[13px] text-[#777C68] mt-1.5">
              Branch: {selectedBranch.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="inline-flex items-center justify-center w-10 h-10 -mr-2 text-[#493D36] hover:text-[#777C68] transition-colors shrink-0"
          >
            <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        {view === 'bag' && (
          <>
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-6">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag
                    className="w-8 h-8 stroke-[1.2] text-[#C9AFA3] mb-4"
                    aria-hidden="true"
                  />
                  <p className="font-serif text-[24px] text-[#493D36] mb-2">
                    Your bag is currently empty
                  </p>
                  <p className="text-[15px] leading-[1.65] text-[#493D36]/70 max-w-xs">
                    Explore our signature floral arrangements to begin curating
                    your selection.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E9DED3]">
                  {items.map(({ product, quantity }) => (
                    <li key={product.id} className="py-5 flex gap-4">
                      <div className="w-20 h-20 shrink-0 bg-[#E9DED3]/50 border border-[#E9DED3] overflow-hidden">
                        <EditorialImage
                          src={product.imageSrc}
                          alt={product.imageAlt}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-[20px] text-[#493D36] leading-tight truncate">
                            {product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`Remove ${product.name}`}
                            className="text-[#493D36]/50 hover:text-[#493D36] transition-colors p-1"
                          >
                            <Trash2
                              className="w-4 h-4 stroke-[1.4]"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                          <div className="inline-flex items-center border border-[#E9DED3] bg-[#FFFFFF]">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(product.id, -1)}
                              aria-label={`Decrease quantity of ${product.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                            >
                              <Minus
                                className="w-3.5 h-3.5 stroke-[1.5]"
                                aria-hidden="true"
                              />
                            </button>
                            <span className="w-8 text-center text-[14px] tabular-nums text-[#493D36]">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(product.id, 1)}
                              aria-label={`Increase quantity of ${product.name}`}
                              className="w-8 h-8 inline-flex items-center justify-center text-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                            >
                              <Plus
                                className="w-3.5 h-3.5 stroke-[1.5]"
                                aria-hidden="true"
                              />
                            </button>
                          </div>

                          <span className="text-[15px] font-medium tabular-nums text-[#493D36]">
                            {product.pricePhp > 0
                              ? formatPhp(product.pricePhp * quantity)
                              : formatProductPrice(product.pricePhp)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="px-5 sm:px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-6 border-t border-[#E9DED3] bg-[#E9DED3]/35 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[16px] text-[#493D36]">
                <span>Estimated Subtotal</span>
                <span className="font-medium tabular-nums">
                  {subtotalDisplay}
                </span>
              </div>
              <p className="text-[13px] leading-[1.65] text-[#493D36]/75">
                Send your curated bag directly to our {selectedBranch.name}{' '}
                florists to confirm stem availability, delivery, or studio
                pickup.
              </p>
              <button
                type="button"
                onClick={handleOpenInquiryForm}
                className="w-full py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
              >
                Contact Studio
              </button>
            </div>
          </>
        )}

        {view === 'inquiry' && (
          <form
            onSubmit={handleSubmitInquiry}
            className="flex-1 flex flex-col overflow-y-auto overflow-x-hidden overscroll-contain"
          >
            <div className="flex-1 px-5 sm:px-6 py-6 space-y-4 text-sm min-w-0">
              {items.length > 0 && (
                <div className="p-4 bg-[#FFFFFF] border border-[#E9DED3] space-y-2">
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.14em] text-[#777C68]">
                    <span>Selected Arrangements</span>
                    <span className="tabular-nums font-medium text-[#493D36]">
                      {subtotalDisplay}
                    </span>
                  </div>
                  <ul className="space-y-1 text-[13px] text-[#493D36]/85">
                    {items.map(({ product, quantity }) => (
                      <li
                        key={product.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span className="truncate">
                          {quantity} × {product.name}
                        </span>
                        <span className="tabular-nums shrink-0 text-[#6A5E56]">
                          {product.pricePhp > 0
                            ? formatPhp(product.pricePhp * quantity)
                            : 'Inquire Now'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {submitError && (
                <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-[13px] text-[#8F4A43]">
                  {submitError}
                </div>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                  Your Name *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="block w-full min-w-0 max-w-full appearance-none px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Fulfillment
                  </label>
                  <select
                    value={fulfillmentOption}
                    onChange={(e) => {
                      const next = e.target.value as InquiryFulfillmentOption;
                      setFulfillmentOption(next);
                      setMessage((prev) =>
                        switchInquiryNotesTemplate(prev, next)
                      );
                    }}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  >
                    <option value="delivery">Delivery</option>
                    <option value="pickup">Pickup</option>
                  </select>
                </div>

                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Occasion
                  </label>
                  <select
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  >
                    {OCCASION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                  Delivery / Card Notes {items.length === 0 ? '*' : ''}
                </label>
                <textarea
                  rows={fulfillmentOption === 'delivery' ? 5 : 4}
                  required={items.length === 0}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] leading-relaxed focus:outline-none focus:border-[#493D36]"
                />
              </div>
            </div>

            <div className="px-5 sm:px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-[#E9DED3] bg-[#E9DED3]/35 space-y-2.5">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Sending...' : 'Send Inquiry to Studio'}</span>
              </button>

              <div className="flex items-center gap-3 py-1">
                <span className="h-px flex-1 bg-[#493D36]/15" aria-hidden="true" />
                <span className="text-[10px] tracking-[0.18em] uppercase text-[#6A5E56]">
                  Or Send Directly
                </span>
                <span className="h-px flex-1 bg-[#493D36]/15" aria-hidden="true" />
              </div>

              <a
                href={smsHref}
                onClick={handleCopyBeforeText}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#FFFFFF] border border-[#493D36]/30 text-[#493D36] text-[12px] tracking-[0.15em] uppercase font-medium hover:border-[#493D36] hover:bg-[#F7F4EF] transition-colors"
              >
                <MessageSquare className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
                <span>Send Inquiry via Text</span>
              </a>

              <a
                href={messengerHref}
                target={isIosDevice || isAndroidDevice ? undefined : '_blank'}
                rel={isIosDevice || isAndroidDevice ? undefined : 'noopener noreferrer'}
                onClick={handleMessengerClick}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-[#FFFFFF] border border-[#493D36]/30 text-[#493D36] text-[12px] tracking-[0.15em] uppercase font-medium hover:border-[#493D36] hover:bg-[#F7F4EF] transition-colors"
              >
                <MessageCircle className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
                <span>Send Inquiry via Messenger</span>
              </a>

              <a
                href={`tel:${normalizedPhone}`}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 bg-transparent border border-[#493D36]/25 text-[#493D36] text-[12px] tracking-[0.15em] uppercase font-medium hover:border-[#493D36] hover:bg-[#FFFFFF]/70 transition-colors"
              >
                <Phone className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
                <span>Call Studio Now</span>
              </a>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onInquireStudio();
                }}
                className="w-full pt-1 text-center text-[11px] tracking-[0.1em] uppercase text-[#6A5E56] hover:text-[#493D36] transition-colors"
              >
                Or view branch phone &amp; studio address
              </button>
            </div>
          </form>
        )}

        {view === 'submitted' && (
          <div className="flex-1 flex flex-col justify-between px-6 py-8">
            <div className="my-auto text-center space-y-4">
              <CheckCircle2
                className="w-9 h-9 text-[#777C68] mx-auto stroke-[1.5]"
                aria-hidden="true"
              />
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-[#777C68] mb-2">
                  Received by {selectedBranch.name}
                  {submittedRef ? ` · Ref ${submittedRef}` : ''}
                </p>
                <h3 className="font-serif text-[32px] font-normal text-[#493D36] leading-tight">
                  Thank You for Reaching Out
                </h3>
              </div>
              <p className="text-[15px] leading-[1.7] text-[#493D36]/80 max-w-sm mx-auto">
                Your inquiry and selected arrangements have been logged with our{' '}
                {selectedBranch.name} florists. We will follow up via email or
                phone shortly.
              </p>
            </div>

            <div className="space-y-3 pt-6 border-t border-[#E9DED3]">
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
              >
                Return to Storefront
              </button>
              <button
                type="button"
                onClick={() => setView('bag')}
                className="w-full py-3 px-6 border border-[#E9DED3] bg-[#FFFFFF] text-[#493D36] text-[13px] tracking-[0.14em] uppercase hover:border-[#493D36] transition-colors"
              >
                View Bag Items
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
