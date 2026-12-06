import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Flower2,
  MapPin,
  PackageCheck,
  Phone,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  FulfillmentType,
  OrderStatus,
  PaymentStatus,
} from '../types/admin';
import type { BranchId, BranchInfo } from '../types/storefront';

export interface TrackedOrderResponse {
  receiptNumber: string;
  branch: {
    id: BranchId;
    name: string;
    address: string;
    hours: string;
    phone: string;
  };
  customerFirstName: string;
  recipientFirstName: string;
  fulfillmentType: FulfillmentType;
  scheduledDate: string;
  scheduledTimeSlot?: string | null;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  subtotalCentavos: number;
  deliveryFeeCentavos: number;
  totalCentavos: number;
  amountPaidCentavos: number;
  balanceDueCentavos: number;
  createdAt: string;
  updatedAt: string;
  items: Array<{
    id: string;
    name: string;
    unitPriceCentavos: number;
    quantity: number;
    lineTotalCentavos: number;
  }>;
  history: Array<{
    id: string;
    status: OrderStatus;
    note: string | null;
    createdAt: string;
  }>;
}

interface TrackOrderPageProps {
  branches: BranchInfo[];
  initialReceipt?: string | null;
  onContactStudio: () => void;
}

const DELIVERY_STEPS: Array<{
  status: OrderStatus;
  label: string;
  caption: string;
}> = [
  {
    status: 'pending',
    label: 'Order Received',
    caption: 'Logged with our Batangas studio',
  },
  {
    status: 'confirmed',
    label: 'Confirmed',
    caption: 'Stems & schedule verified',
  },
  {
    status: 'preparing',
    label: 'Arranging Blooms',
    caption: 'Handcrafted by our florists',
  },
  {
    status: 'ready',
    label: 'Ready for Dispatch',
    caption: 'Wrapped & quality checked',
  },
  {
    status: 'out_for_delivery',
    label: 'Out for Delivery',
    caption: 'On the way via local courier',
  },
  {
    status: 'completed',
    label: 'Delivered',
    caption: 'Received with care',
  },
];

const PICKUP_STEPS: Array<{
  status: OrderStatus;
  label: string;
  caption: string;
}> = [
  {
    status: 'pending',
    label: 'Order Received',
    caption: 'Logged with our Batangas studio',
  },
  {
    status: 'confirmed',
    label: 'Confirmed',
    caption: 'Stems & pickup time verified',
  },
  {
    status: 'preparing',
    label: 'Arranging Blooms',
    caption: 'Handcrafted by our florists',
  },
  {
    status: 'ready',
    label: 'Ready for Pickup',
    caption: 'Waiting at our studio counter',
  },
  {
    status: 'completed',
    label: 'Picked Up',
    caption: 'Collected from our studio',
  },
];

const WALK_IN_STEPS: Array<{
  status: OrderStatus;
  label: string;
  caption: string;
}> = [
  {
    status: 'pending',
    label: 'Order Logged',
    caption: 'Recorded at our Batangas counter',
  },
  {
    status: 'confirmed',
    label: 'Confirmed',
    caption: 'Stems & details confirmed',
  },
  {
    status: 'preparing',
    label: 'Arranging Blooms',
    caption: 'Handcrafted by our florists',
  },
  {
    status: 'ready',
    label: 'Ready at Counter',
    caption: 'Wrapped & ready to claim',
  },
  {
    status: 'completed',
    label: 'Completed',
    caption: 'Handed over in studio',
  },
];

function formatCentavos(centavos: number): string {
  const pesos = centavos / 100;
  return `₱${pesos.toLocaleString('en-PH', {
    minimumFractionDigits: Number.isInteger(pesos) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateTime(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function formatScheduledDate(dateStr: string): string {
  if (!dateStr) return 'To be confirmed';
  try {
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return parsed.toLocaleDateString('en-PH', {
      weekday: 'short',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatOrderStatusLabel(
  status: OrderStatus,
  fulfillmentType: FulfillmentType
): string {
  switch (status) {
    case 'pending':
      return fulfillmentType === 'walk_in' ? 'Order Logged' : 'Order Received';
    case 'confirmed':
      return 'Confirmed';
    case 'preparing':
      return 'Arranging Blooms';
    case 'ready':
      return fulfillmentType === 'walk_in'
        ? 'Ready at Counter'
        : fulfillmentType === 'pickup'
          ? 'Ready for Pickup'
          : 'Ready for Dispatch';
    case 'out_for_delivery':
      return 'Out for Delivery';
    case 'completed':
      return fulfillmentType === 'walk_in'
        ? 'Completed'
        : fulfillmentType === 'pickup'
          ? 'Picked Up'
          : 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return String(status).replace(/_/g, ' ');
  }
}

function formatPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Paid in Full';
    case 'deposit_paid':
      return 'Deposit Paid';
    case 'partially_paid':
      return 'Partially Paid';
    case 'pending_verification':
      return 'Payment Verifying';
    case 'refunded':
      return 'Refunded';
    case 'voided':
      return 'Voided';
    default:
      return 'Payment Pending';
  }
}

function normalizePhoneHref(phone: string): string {
  const digits = phone.replace(/[^0-9+]/g, '');
  if (digits.startsWith('09') && digits.length === 11) {
    return `tel:+63${digits.slice(1)}`;
  }
  return `tel:${digits}`;
}

export function TrackOrderPage({
  branches,
  initialReceipt,
  onContactStudio,
}: TrackOrderPageProps) {
  const [receiptInput, setReceiptInput] = useState(
    (initialReceipt ?? '').toUpperCase()
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrderResponse | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const performLookup = useCallback(async (rawReceipt: string, syncUrl = true) => {
    const cleaned = rawReceipt.trim().replace(/^#+/, '').toUpperCase();
    if (!cleaned) {
      setError('Please enter your order or receipt number (for example, 1, 000001, or MFS-2026-000001).');
      setOrder(null);
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    if (syncUrl && typeof window !== 'undefined') {
      const nextUrl = `/track?receipt=${encodeURIComponent(cleaned)}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
    }

    try {
      const response = await fetch(
        `/api/orders/track?receipt=${encodeURIComponent(cleaned)}`,
        {
          headers: { Accept: 'application/json' },
        }
      );

      const contentType = response.headers.get('Content-Type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) {
        throw new Error(
          'Live order tracking is available when connected to Maya’s Cloudflare studio server.'
        );
      }

      const payload = (await response.json()) as {
        order?: TrackedOrderResponse;
        error?: string;
      };

      if (!response.ok || !payload.order) {
        setOrder(null);
        setError(
          payload.error ||
            'No order matched that receipt number. Please double-check and try again.'
        );
        return;
      }

      setOrder(payload.order);
      if (syncUrl && typeof window !== 'undefined' && payload.order.receiptNumber) {
        const canonicalUrl = `/track?receipt=${encodeURIComponent(
          payload.order.receiptNumber
        )}`;
        if (`${window.location.pathname}${window.location.search}` !== canonicalUrl) {
          window.history.replaceState({}, '', canonicalUrl);
        }
      }
    } catch (err) {
      setOrder(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to look up that receipt right now. Please try again shortly.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const candidate = (initialReceipt ?? '').trim().toUpperCase();
    if (candidate) {
      setReceiptInput(candidate);
      void performLookup(candidate, false);
    }
  }, [initialReceipt, performLookup]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(receiptInput, true);
  };

  const steps =
    order?.fulfillmentType === 'walk_in'
      ? WALK_IN_STEPS
      : order?.fulfillmentType === 'pickup'
        ? PICKUP_STEPS
        : DELIVERY_STEPS;

  const activeStepIndex = order
    ? (() => {
        if (order.orderStatus === 'cancelled') return -1;
        const idx = steps.findIndex((s) => s.status === order.orderStatus);
        if (idx >= 0) return idx;
        if (
          (order.fulfillmentType === 'pickup' ||
            order.fulfillmentType === 'walk_in') &&
          order.orderStatus === 'out_for_delivery'
        ) {
          return steps.findIndex((s) => s.status === 'ready');
        }
        return 0;
      })()
    : -1;

  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 lg:pt-12 lg:pb-24">
      <div className="max-w-[1160px] mx-auto px-5 sm:px-8 lg:px-12">
        {/* Page Heading */}
        <div className="max-w-2xl mx-auto text-center mb-8 sm:mb-10">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Live Order Status · No Sign-In Required
          </p>
          <h1 className="font-serif text-[38px] sm:text-[50px] font-normal leading-[1.08] text-[#493D36] mb-3">
            Track Your Order
          </h1>
          <p className="text-[15px] sm:text-[16px] leading-[1.7] text-[#493D36]/75">
            Enter your Maya&apos;s Flower Shop receipt number to check the live
            preparation, pickup, or delivery progress of your arrangement.
          </p>
        </div>

        {/* Receipt Search Card */}
        <div className="max-w-2xl mx-auto bg-[#FFFFFF] border border-[#E9DED3] p-5 sm:p-7 mb-8 sm:mb-10">
          <form onSubmit={handleSubmit} className="space-y-3">
            <label
              htmlFor="track-receipt-input"
              className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56]"
            >
              Order or Receipt Number
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-4 h-4 text-[#777C68] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="track-receipt-input"
                  type="text"
                  value={receiptInput}
                  onChange={(e) => setReceiptInput(e.target.value.toUpperCase())}
                  placeholder="e.g. 1, 000001, or MFS-2026-000001"
                  autoComplete="off"
                  spellCheck={false}
                  className="w-full min-w-0 pl-10 pr-4 py-3 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] tracking-[0.04em] uppercase placeholder:normal-case placeholder:tracking-normal placeholder:text-[#493D36]/45 focus:outline-none focus:border-[#493D36]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 px-7 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {loading ? 'Checking...' : 'Track Order'}
              </button>
            </div>
            <p className="text-[12px] text-[#493D36]/60">
              Just enter the ending digits from your receipt (like <span className="font-medium text-[#493D36]/80">1</span> or <span className="font-medium text-[#493D36]/80">000001</span>), or the full code (<span className="tabular-nums">MFS-2026-000001</span>).
            </p>
          </form>

          {error && (
            <div className="mt-4 p-4 bg-[#FDF5F4] border border-[#E2B9B4] text-[14px] text-[#8F4A43] leading-relaxed">
              {error}
            </div>
          )}
        </div>

        {/* Loading Skeleton */}
        {loading && (
          <div className="bg-[#FFFFFF] border border-[#E9DED3] p-6 sm:p-8 space-y-6 animate-pulse">
            <div className="flex flex-wrap justify-between gap-4">
              <div className="space-y-2">
                <div className="h-3 w-32 bg-[#E9DED3]" />
                <div className="h-8 w-56 bg-[#E9DED3]" />
              </div>
              <div className="h-7 w-36 bg-[#E9DED3]" />
            </div>
            <div className="h-20 w-full bg-[#F7F4EF]" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="h-44 bg-[#F7F4EF]" />
              <div className="h-44 bg-[#F7F4EF]" />
            </div>
          </div>
        )}

        {/* Tracked Order Result */}
        {!loading && order && (
          <div className="space-y-6">
            {/* Primary Status & Progress Stepper Card */}
            <div className="bg-[#FFFFFF] border border-[#E9DED3] p-5 sm:p-8 lg:p-10">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#E9DED3]">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#777C68] mb-1.5">
                    {order.branch.name} ·{' '}
                    {order.fulfillmentType === 'walk_in'
                      ? 'Walk-in Order'
                      : order.fulfillmentType === 'pickup'
                        ? 'Studio Pickup'
                        : 'Local Batangas Delivery'}
                  </p>
                  <h2 className="font-serif text-[26px] sm:text-[36px] font-normal text-[#493D36] leading-tight break-all">
                    {order.receiptNumber}
                  </h2>
                  <p className="text-[14px] text-[#493D36]/75 mt-1">
                    Prepared for <span className="font-medium text-[#493D36]">{order.recipientFirstName}</span>
                    {order.customerFirstName &&
                    order.customerFirstName.toLowerCase() !==
                      order.recipientFirstName.toLowerCase()
                      ? ` · Ordered by ${order.customerFirstName}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-1.5">
                  <span
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-[12px] tracking-[0.14em] uppercase font-medium border ${
                      order.orderStatus === 'cancelled'
                        ? 'bg-[#FDF5F4] border-[#E2B9B4] text-[#8F4A43]'
                        : order.orderStatus === 'completed'
                          ? 'bg-[#EEF2EB] border-[#C6D1BF] text-[#493D36]'
                          : 'bg-[#F7F4EF] border-[#C9AFA3] text-[#493D36]'
                    }`}
                  >
                    {order.orderStatus === 'cancelled' ? (
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : order.orderStatus === 'out_for_delivery' ? (
                      <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : order.orderStatus === 'completed' ? (
                      <PackageCheck className="w-3.5 h-3.5 text-[#777C68]" aria-hidden="true" />
                    ) : (
                      <Flower2 className="w-3.5 h-3.5 text-[#777C68]" aria-hidden="true" />
                    )}
                    <span>
                      {formatOrderStatusLabel(
                        order.orderStatus,
                        order.fulfillmentType
                      )}
                    </span>
                  </span>
                  <span className="text-[12px] text-[#6A5E56]">
                    Scheduled: {formatScheduledDate(order.scheduledDate)}
                    {order.scheduledTimeSlot ? ` · ${order.scheduledTimeSlot}` : ''}
                  </span>
                </div>
              </div>

              {/* Cancelled Notice OR Live Step-by-Step Progress */}
              {order.orderStatus === 'cancelled' ? (
                <div className="mt-6 p-5 bg-[#FDF5F4] border border-[#E2B9B4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#8F4A43] mb-1">
                      This order has been cancelled.
                    </p>
                    <p className="text-[13px] text-[#8F4A43]/85">
                      If you believe this is a mistake or would like to reschedule
                      your floral arrangement, please contact our{' '}
                      {order.branch.name} studio.
                    </p>
                  </div>
                  <a
                    href={normalizePhoneHref(order.branch.phone)}
                    className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#493D36] text-[#F7F4EF] text-[12px] tracking-[0.14em] uppercase hover:bg-[#3A302A] transition-colors whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call Studio</span>
                  </a>
                </div>
              ) : (
                <div className="pt-7">
                  {/* Desktop Horizontal Stepper (lg+ so 6-step delivery stays spacious) */}
                  <ol className="hidden lg:grid gap-3" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
                    {steps.map((step, index) => {
                      const isDone = index < activeStepIndex;
                      const isCurrent = index === activeStepIndex;
                      return (
                        <li key={step.status} className="relative flex flex-col">
                          <div className="flex items-center mb-3">
                            <div
                              className={`w-8 h-8 shrink-0 flex items-center justify-center border text-[12px] font-medium transition-colors ${
                                isDone
                                  ? 'bg-[#493D36] border-[#493D36] text-[#F7F4EF]'
                                  : isCurrent
                                    ? 'bg-[#F7F4EF] border-[#493D36] text-[#493D36] ring-4 ring-[#E9DED3]/70'
                                    : 'bg-[#FFFFFF] border-[#E9DED3] text-[#493D36]/40'
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-4 h-4 stroke-[2]" aria-hidden="true" />
                              ) : (
                                <span>{index + 1}</span>
                              )}
                            </div>
                            {index < steps.length - 1 && (
                              <div
                                aria-hidden="true"
                                className={`h-px flex-1 ml-2 ${
                                  index < activeStepIndex
                                    ? 'bg-[#493D36]'
                                    : 'bg-[#E9DED3]'
                                }`}
                              />
                            )}
                          </div>
                          <p
                            className={`text-[13px] font-medium leading-snug ${
                              isDone || isCurrent
                                ? 'text-[#493D36]'
                                : 'text-[#493D36]/45'
                            }`}
                          >
                            {step.label}
                          </p>
                          <p
                            className={`text-[12px] leading-relaxed mt-0.5 pr-2 ${
                              isDone || isCurrent
                                ? 'text-[#493D36]/70'
                                : 'text-[#493D36]/35'
                            }`}
                          >
                            {step.caption}
                          </p>
                        </li>
                      );
                    })}
                  </ol>

                  {/* Mobile & Tablet Vertical Timeline */}
                  <ol className="lg:hidden space-y-0">
                    {steps.map((step, index) => {
                      const isDone = index < activeStepIndex;
                      const isCurrent = index === activeStepIndex;
                      return (
                        <li key={step.status} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <div
                              className={`w-7 h-7 shrink-0 flex items-center justify-center border text-[11px] font-medium ${
                                isDone
                                  ? 'bg-[#493D36] border-[#493D36] text-[#F7F4EF]'
                                  : isCurrent
                                    ? 'bg-[#F7F4EF] border-[#493D36] text-[#493D36] ring-4 ring-[#E9DED3]/70'
                                    : 'bg-[#FFFFFF] border-[#E9DED3] text-[#493D36]/40'
                              }`}
                            >
                              {isDone ? (
                                <Check className="w-3.5 h-3.5 stroke-[2]" aria-hidden="true" />
                              ) : (
                                <span>{index + 1}</span>
                              )}
                            </div>
                            {index < steps.length - 1 && (
                              <div
                                aria-hidden="true"
                                className={`w-px flex-1 min-h-[26px] my-1 ${
                                  index < activeStepIndex
                                    ? 'bg-[#493D36]'
                                    : 'bg-[#E9DED3]'
                                }`}
                              />
                            )}
                          </div>
                          <div className="pb-4">
                            <p
                              className={`text-[14px] font-medium leading-tight ${
                                isDone || isCurrent
                                  ? 'text-[#493D36]'
                                  : 'text-[#493D36]/45'
                              }`}
                            >
                              {step.label}
                            </p>
                            <p
                              className={`text-[12px] mt-0.5 ${
                                isDone || isCurrent
                                  ? 'text-[#493D36]/70'
                                  : 'text-[#493D36]/35'
                              }`}
                            >
                              {step.caption}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>

            {/* Bottom Two-Column Details */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Order Items & Payment Summary */}
              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E9DED3] p-5 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E9DED3] mb-4">
                    <h3 className="font-serif text-[22px] sm:text-[24px] font-normal text-[#493D36]">
                      Arrangement Summary
                    </h3>
                    <span className="text-[11px] uppercase tracking-[0.14em] text-[#777C68] px-2.5 py-1 bg-[#F7F4EF] border border-[#E9DED3] whitespace-nowrap">
                      {formatPaymentStatusLabel(order.paymentStatus)}
                    </span>
                  </div>

                  {order.items.length > 0 ? (
                    <ul className="divide-y divide-[#E9DED3]/80 mb-5">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="py-3 flex items-center justify-between gap-4 text-[14px]"
                        >
                          <div className="min-w-0">
                            <span className="text-[#493D36] font-medium">
                              {item.quantity} × {item.name}
                            </span>
                          </div>
                          <span className="tabular-nums text-[#493D36]/85 shrink-0">
                            {formatCentavos(item.lineTotalCentavos)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[14px] text-[#493D36]/70 py-4">
                      Bespoke floral arrangement prepared by our{' '}
                      {order.branch.name} studio.
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-[#E9DED3] space-y-2 text-[14px]">
                  <div className="flex justify-between text-[#493D36]/75">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatCentavos(order.subtotalCentavos)}
                    </span>
                  </div>
                  {order.deliveryFeeCentavos > 0 && (
                    <div className="flex justify-between text-[#493D36]/75">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums">
                        {formatCentavos(order.deliveryFeeCentavos)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between font-medium text-[#493D36] pt-2 border-t border-[#E9DED3]/70 text-[15px]">
                    <span>Total</span>
                    <span className="tabular-nums">
                      {formatCentavos(order.totalCentavos)}
                    </span>
                  </div>
                  {order.balanceDueCentavos > 0 && (
                    <div className="flex justify-between text-[#777C68] text-[13px]">
                      <span>Remaining Balance</span>
                      <span className="tabular-nums font-medium">
                        {formatCentavos(order.balanceDueCentavos)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Studio Updates & Branch Contact */}
              <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E9DED3] p-5 sm:p-7 flex flex-col justify-between gap-6">
                <div>
                  <h3 className="font-serif text-[24px] font-normal text-[#493D36] pb-4 border-b border-[#E9DED3] mb-4">
                    Status Timeline
                  </h3>
                  {order.history.length > 0 ? (
                    <ul className="space-y-4">
                      {order.history
                        .slice()
                        .reverse()
                        .map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-start gap-3 text-[13px]"
                          >
                            <Clock
                              className="w-4 h-4 text-[#777C68] shrink-0 mt-0.5 stroke-[1.5]"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-[#493D36]">
                                {formatOrderStatusLabel(
                                  entry.status,
                                  order.fulfillmentType
                                )}
                              </p>
                              {entry.note && (
                                <p className="text-[#493D36]/75 mt-0.5 leading-relaxed">
                                  {entry.note}
                                </p>
                              )}
                              <p className="text-[11px] text-[#6A5E56] mt-0.5">
                                {formatDateTime(entry.createdAt)}
                              </p>
                            </div>
                          </li>
                        ))}
                    </ul>
                  ) : (
                    <p className="text-[14px] text-[#493D36]/70">
                      Order logged on {formatDateTime(order.createdAt)}.
                    </p>
                  )}
                </div>

                <div className="pt-5 border-t border-[#E9DED3] space-y-2.5 text-[13px] text-[#493D36]/80">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#777C68]">
                    Fulfilling Studio
                  </p>
                  <p className="font-medium text-[#493D36] text-[14px]">
                    {order.branch.name}
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin
                      className="w-3.5 h-3.5 text-[#777C68] shrink-0 mt-1 stroke-[1.5]"
                      aria-hidden="true"
                    />
                    <span>{order.branch.address}</span>
                  </p>
                  <p className="text-[12px] text-[#6A5E56]">{order.branch.hours}</p>
                  <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
                    <a
                      href={normalizePhoneHref(order.branch.phone)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 bg-[#493D36] text-[#F7F4EF] text-[11px] tracking-[0.14em] uppercase hover:bg-[#3A302A] transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Call {order.branch.phone}</span>
                    </a>
                    <button
                      type="button"
                      onClick={onContactStudio}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 border border-[#E9DED3] bg-[#F7F4EF] text-[#493D36] text-[11px] tracking-[0.14em] uppercase hover:border-[#493D36] transition-colors"
                    >
                      <span>Contact Studio</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Helpful Studio Contact Info Before First Search */}
        {!loading && !order && !hasSearched && (
          <div className="max-w-2xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
            {branches.map((branch) => (
              <div
                key={branch.id}
                className="bg-[#FFFFFF]/75 border border-[#E9DED3] p-5 text-[13px] text-[#493D36]/80 space-y-1.5"
              >
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#777C68]">
                  Need Help Finding Your Receipt?
                </p>
                <p className="font-serif text-[22px] text-[#493D36]">
                  {branch.name}
                </p>
                <p className="text-[#493D36]/75">{branch.hours}</p>
                <a
                  href={normalizePhoneHref(branch.phone)}
                  className="inline-flex items-center gap-1.5 pt-1 text-[#493D36] font-medium hover:text-[#777C68] transition-colors tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-[#777C68]" aria-hidden="true" />
                  <span>{branch.phone}</span>
                </a>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
