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
import type { BagItem, BranchId, BranchInfo } from '../types/storefront';
import { TARGET_BUDGET_OPTIONS } from '../utils/inquiryOptions';
import { EditorialImage } from './EditorialImage';
import {
  buildSubmittedInquiryNotes,
  formatInquiryFulfillmentLabel,
  getInquiryNotesTemplate,
  switchInquiryNotesTemplate,
  type InquiryFulfillmentOption,
} from '../utils/inquiryNotesTemplate';
import {
  sendOneDeskBrowserFallback,
  type OneDeskFallbackPayload,
} from '../utils/onedeskFallback';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import {
  buildMessengerAction,
  buildSmsHref,
  copyTextToClipboard,
  normalizePhoneForUri,
} from '../utils/studioContactLinks';
import { getManilaScheduleInfo } from '../utils/studioSchedule';

interface BagDrawerProps {
  open: boolean;
  initialView?: 'bag' | 'inquiry';
  items: BagItem[];
  branches: BranchInfo[];
  selectedBranch: BranchInfo;
  onSelectBranch: (branchId: BranchId) => void;
  defaultPhone?: string;
  onClose: () => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onInquireStudio: () => void;
  onInquirySubmitted?: () => void;
}

const OCCASION_OPTIONS = [
  'Bouquet Reservation',
  'Celebrations (Birthday / Anniversary)',
  'Wedding',
  'Sympathy',
  'Altars',
  'Custom / Event',
];

export function BagDrawer({
  open,
  initialView = 'bag',
  items,
  branches,
  selectedBranch,
  onSelectBranch,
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
  const [targetBudget, setTargetBudget] = useState('');
  const [message, setMessage] = useState(() =>
    getInquiryNotesTemplate('delivery')
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submittedMessengerText, setSubmittedMessengerText] = useState('');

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

  const totalArrangementCount = items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const handleOpenInquiryForm = () => {
    setSubmitError(null);
    setView('inquiry');
  };

  const handleSubmitInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedName = customerName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedMessage = message.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');

    if (!trimmedName || phoneDigits.length < 7) {
      setSubmitError('Please enter your name and a valid mobile number.');
      return;
    }
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setSubmitError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (preferredDate && preferredDate < getManilaScheduleInfo().todayDateStr) {
      setSubmitError('Please select today or an upcoming preferred date.');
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
          targetBudget,
          message: buildSubmittedInquiryNotes(fulfillmentOption, trimmedMessage),
          items: items.map(({ product, quantity }) => ({
            name: product.name,
            quantity,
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
        oneDeskForwarded?: boolean;
        oneDeskFallback?: OneDeskFallbackPayload;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to send studio inquiry.');
      }

      if (payload.oneDeskForwarded === false && payload.oneDeskFallback) {
        sendOneDeskBrowserFallback(payload.oneDeskFallback);
      }

      const refCode = payload.inquiryId?.slice(0, 8).toUpperCase() ?? null;
      const snapshotMeta = [
        refCode ? `Ref: ${refCode}` : null,
        `Branch: ${selectedBranch.name}`,
        customerName.trim() ? `Name: ${customerName.trim()}` : null,
        phone.trim() ? `Phone: ${phone.trim()}` : null,
        email.trim() ? `Email: ${email.trim()}` : null,
        occasion.trim() ? `Occasion: ${occasion.trim()}` : null,
        preferredDate.trim() ? `Preferred Date: ${preferredDate.trim()}` : null,
        `Target Budget: ${targetBudget.trim() || 'Flexible / Unspecified'}`,
      ].filter(Boolean);

      const snapshotArrangements =
        items.length > 0
          ? [
              'Requested Arrangements:',
              ...items.map(
                ({ product, quantity }) => `- ${quantity}x ${product.name}`
              ),
            ]
          : [];

      const snapshotText = [
        snapshotMeta.join('\n'),
        message.trim(),
        snapshotArrangements.join('\n'),
      ]
        .filter(Boolean)
        .join('\n\n');

      setSubmittedRef(refCode);
      setSubmittedMessengerText(snapshotText);
      setTargetBudget('');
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
      'I would like to request a quote for:',
    ];

    if (items.length > 0) {
      lines.push('');
      lines.push('Requested Arrangements:');
      items.forEach(({ product, quantity }) => {
        lines.push(`- ${quantity} x ${product.name}`);
      });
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
    if (targetBudget.trim()) {
      details.push(`Target Budget: ${targetBudget.trim()}`);
    }
    if (message.trim()) details.push(`Notes:\n${message.trim()}`);

    if (details.length > 0) {
      lines.push('');
      lines.push('Inquiry Details:');
      lines.push(...details);
    }

    return lines.join('\n');
  })();

  const smsHref = buildSmsHref(selectedBranch.phone, formattedInquiryMessage);
  const messengerAction = buildMessengerAction(
    selectedBranch.facebookUrl,
    formattedInquiryMessage
  );
  const submittedMessengerAction = buildMessengerAction(
    selectedBranch.facebookUrl,
    submittedMessengerText || formattedInquiryMessage
  );

  const handleCopyBeforeText = () => {
    void copyTextToClipboard(formattedInquiryMessage);
  };

  const manilaSchedule = getManilaScheduleInfo();
  const isTodaySelected =
    Boolean(preferredDate) && preferredDate === manilaSchedule.todayDateStr;
  const isDeliverySelected = fulfillmentOption === 'delivery';
  const isDeliveryTodayPastCutoff =
    isDeliverySelected && isTodaySelected && manilaSchedule.isPastSameDayCutoff;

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
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-[#E9DED3] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {view === 'inquiry' ? (
                <button
                  type="button"
                  onClick={() => setView('bag')}
                  className="inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.14em] text-[#777C68] hover:text-[#493D36] mb-1 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Quote Bag</span>
                </button>
              ) : null}
              <h2 className="font-serif text-[28px] font-normal text-[#493D36] leading-none">
                {view === 'bag'
                  ? 'Quote Bag'
                  : view === 'inquiry'
                    ? 'Request a Quote'
                    : 'Quote Request Sent'}
              </h2>
              {view === 'submitted' && (
                <p className="text-[13px] text-[#777C68] mt-1.5">
                  Branch: {selectedBranch.name}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close shopping bag"
              className="inline-flex items-center justify-center w-10 h-10 -mr-2 -mt-1 text-[#493D36] hover:text-[#777C68] transition-colors shrink-0"
            >
              <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
            </button>
          </div>

          {view !== 'submitted' && branches.length > 1 && (
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68] mb-1.5">
                Fulfilling Studio Branch
              </p>
              <div
                role="tablist"
                aria-label="Select fulfilling studio branch"
                className="grid grid-cols-2 gap-1 bg-[#FFFFFF] border border-[#E9DED3] p-0.5"
              >
                {branches.map((branch) => {
                  const isActive = branch.id === selectedBranch.id;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectBranch(branch.id)}
                      className={`py-1.5 px-2.5 text-[11px] uppercase tracking-[0.13em] transition-colors whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-[#493D36] text-[#F7F4EF] font-medium'
                          : 'text-[#493D36]/75 hover:text-[#493D36]'
                      }`}
                    >
                      {branch.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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
                    your quote selection.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E9DED3]">
                  {items.map(({ product, quantity }) => (
                    <li
                      key={product.id}
                      className="py-5 flex gap-4"
                    >
                      <div className="w-20 h-20 shrink-0 bg-[#E9DED3]/50 border border-[#E9DED3] overflow-hidden">
                        <EditorialImage
                          src={product.imageSrc}
                          alt={product.imageAlt}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-serif text-[20px] text-[#493D36] leading-tight truncate">
                              {product.name}
                            </h3>
                          </div>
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

                          <span className="text-[11px] uppercase tracking-[0.14em] text-[#6A5E56]">
                            Bespoke Quote
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="px-5 sm:px-6 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-6 border-t border-[#E9DED3] bg-[#E9DED3]/35 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[#493D36]">
                <span className="text-[11px] uppercase tracking-[0.16em] text-[#777C68]">
                  Selected Arrangements
                </span>
                <span className="font-medium tabular-nums">
                  {totalArrangementCount}{' '}
                  {totalArrangementCount === 1 ? 'arrangement' : 'arrangements'}
                </span>
              </div>
              <p className="text-[13px] leading-[1.65] text-[#493D36]/75">
                Seasonal pricing is crafted to order. Send your selection to our{' '}
                {selectedBranch.name} florists for a personalized quote and
                stem availability.
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleOpenInquiryForm}
                  className="w-full py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                >
                  Proceed to Quote
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 px-4 text-[11px] tracking-[0.15em] uppercase text-[#6A5E56] hover:text-[#493D36] transition-colors"
                >
                  Continue Browsing
                </button>
              </div>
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
                    <span>Requested Arrangements</span>
                    <span className="tabular-nums font-medium text-[#493D36]">
                      {totalArrangementCount}{' '}
                      {totalArrangementCount === 1 ? 'item' : 'items'}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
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
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    min={manilaSchedule.todayDateStr}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="block w-full min-w-0 max-w-full appearance-none px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  />
                </div>
              </div>

              {isDeliveryTodayPastCutoff && (
                <div className="p-3 bg-[#FAF6EE] border border-[#D8C7B4] text-[12.5px] leading-[1.6] text-[#493D36]">
                  <p className="font-medium text-[#493D36] mb-0.5">
                    Past our 2:00 PM same-day delivery cutoff (PHT)
                  </p>
                  <p className="text-[#493D36]/80">
                    You can switch to Studio Pickup if you&apos;d like to collect it today, or message / call our {selectedBranch.name} florists below to check ready-made stems.
                  </p>
                </div>
              )}

              {isDeliverySelected &&
                isTodaySelected &&
                !manilaSchedule.isPastSameDayCutoff && (
                  <p className="text-[12px] leading-[1.55] text-[#6A5E56]">
                    Same-day delivery is subject to daily flower availability and confirmation before 2:00 PM.
                  </p>
                )}

              {!isDeliverySelected && isTodaySelected && (
                <p className="text-[12px] leading-[1.55] text-[#6A5E56]">
                  Same-day studio pickup can be arranged subject to flower availability—message or call us if you need it prepared shortly.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Moment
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

                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Target Budget (Optional)
                  </label>
                  <select
                    value={targetBudget}
                    onChange={(e) => setTargetBudget(e.target.value)}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#FFFFFF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
                  >
                    <option value="">Flexible / Prefer not to say</option>
                    {TARGET_BUDGET_OPTIONS.map((range) => (
                      <option key={range} value={range}>
                        {range}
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
                <span>{submitting ? 'Sending...' : 'Send Quote Request'}</span>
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
                href={messengerAction.href}
                target={messengerAction.isMobileNative ? undefined : '_blank'}
                rel={messengerAction.isMobileNative ? undefined : 'noopener noreferrer'}
                onClick={messengerAction.handleClick}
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
                {selectedBranch.name} florists. We will reach out via SMS or call
                shortly to confirm stem availability and pricing.
              </p>
            </div>

            <div className="space-y-2.5 pt-6 border-t border-[#E9DED3]">
              <a
                href={submittedMessengerAction.href}
                target={submittedMessengerAction.isMobileNative ? undefined : '_blank'}
                rel={submittedMessengerAction.isMobileNative ? undefined : 'noopener noreferrer'}
                onClick={submittedMessengerAction.handleClick}
                className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[12px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
              >
                <MessageCircle className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
                <span>
                  {submittedRef
                    ? `Confirm Faster via Messenger (Ref #${submittedRef})`
                    : 'Confirm Faster via Messenger'}
                </span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 px-6 border border-[#493D36]/30 bg-[#FFFFFF] text-[#493D36] text-[12px] tracking-[0.15em] uppercase font-medium hover:border-[#493D36] transition-colors"
              >
                Return to Storefront
              </button>
              <button
                type="button"
                onClick={() => setView('bag')}
                className="w-full py-2 px-4 text-[11px] tracking-[0.14em] uppercase text-[#6A5E56] hover:text-[#493D36] transition-colors"
              >
                View Quote Bag
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
