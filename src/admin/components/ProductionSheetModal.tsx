import { useEffect, useState } from 'react';
import { Check, ClipboardList, Copy, Printer, X } from 'lucide-react';
import type { AdminOrder } from '../../types/admin';
import { useBodyScrollLock } from '../../utils/useBodyScrollLock';
import {
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPhp,
  formatShortDate,
} from '../api/adminClient';

interface ProductionSheetModalProps {
  orders: AdminOrder[];
  loading?: boolean;
  filterSummary: string;
  onClose: () => void;
}

function buildProductionPlainText(
  orders: AdminOrder[],
  filterSummary: string
): string {
  const lines: string[] = [
    "MAYA'S FLOWER SHOP — FLORIST & DELIVERY SHEET",
    `Filter: ${filterSummary} (${orders.length} ${orders.length === 1 ? 'order' : 'orders'})`,
    '========================================',
  ];

  for (const order of orders) {
    lines.push('');
    lines.push(
      `[${order.receiptNumber}] ${formatBranchLabel(order.branchId)} · ${formatFulfillmentLabel(order.fulfillmentType)}`
    );
    lines.push(
      `Schedule: ${formatShortDate(order.scheduledDate)}${
        order.scheduledTimeSlot ? ` (${order.scheduledTimeSlot})` : ''
      }`
    );

    const items = order.items ?? [];
    if (items.length > 0) {
      lines.push(
        `Blooms: ${items
          .map((i) => `${i.quantity}x ${i.productNameSnapshot}`)
          .join(', ')}`
      );
    }

    if (order.fulfillmentType === 'delivery') {
      lines.push(
        `Recipient: ${order.recipientName || order.customerName || '—'}${
          order.recipientPhone || order.customerPhone
            ? ` (${order.recipientPhone || order.customerPhone})`
            : ''
        }`
      );
      if (order.deliveryAddress) {
        lines.push(`Address: ${order.deliveryAddress}`);
      }
    } else {
      lines.push(
        `Customer: ${order.customerName || 'Walk-in'}${
          order.customerPhone ? ` (${order.customerPhone})` : ''
        }`
      );
    }

    if (order.cardMessage) {
      lines.push(`Card Note: "${order.cardMessage}"`);
    }
    if (order.notes) {
      lines.push(`Studio Notes: ${order.notes}`);
    }

    lines.push(
      order.balanceDueCentavos > 0
        ? `Payment: COLLECT ${formatPhp(order.balanceDueCentavos)} (Total ${formatPhp(order.totalCentavos)})`
        : `Payment: PAID IN FULL (${formatPhp(order.totalCentavos)})`
    );
    lines.push('----------------------------------------');
  }

  return lines.join('\n');
}

export function ProductionSheetModal({
  orders,
  loading = false,
  filterSummary,
  onClose,
}: ProductionSheetModalProps) {
  const [copied, setCopied] = useState(false);

  useBodyScrollLock(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async () => {
    const text = buildProductionPlainText(orders, filterSummary);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-[#493D36]/50 maya-no-print"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#F7F4EF] border border-[#E9DED3] shadow-xl">
        {/* Top Action Bar */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#E9DED3] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 maya-no-print">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 text-[#777C68] shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68]">
                Florist &amp; Delivery Team
              </p>
              <p className="text-sm font-medium text-[#493D36] truncate">
                Production Sheet · {orders.length}{' '}
                {orders.length === 1 ? 'order' : 'orders'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading || orders.length === 0}
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] text-xs font-medium hover:border-[#493D36] disabled:opacity-50 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5D7356]" />
                  <span>Copied for Chat</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy for Messenger</span>
                </>
              )}
            </button>
            <button
              type="button"
              disabled={loading || orders.length === 0}
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#493D36] text-[#F7F4EF] text-xs font-medium hover:bg-[#3A302A] disabled:opacity-50 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close production sheet"
              className="p-1.5 text-[#6A5E56] hover:text-[#493D36]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet */}
        <div className="p-3 sm:p-6">
          <div className="maya-printable-receipt bg-white border border-[#E9DED3] p-4 sm:p-8 space-y-5 text-[#493D36]">
            {/* Header */}
            <div className="flex items-center gap-3.5 border-b border-[#E9DED3] pb-4">
              <img
                src="/assets/maya-logo.png"
                alt="Maya's Flower Shop logo"
                className="w-12 h-12 rounded-full object-cover border border-[#E9DED3] shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#777C68]">
                  Florist &amp; Delivery Production Sheet
                </p>
                <h2 className="font-serif text-2xl text-[#493D36] leading-tight">
                  Maya&apos;s Flower Shop
                </h2>
                <p className="text-xs text-[#6A5E56]">
                  View: {filterSummary} · {orders.length}{' '}
                  {orders.length === 1 ? 'order' : 'orders'}
                </p>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-24 bg-[#F7F4EF] animate-pulse" />
                ))}
              </div>
            ) : orders.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6A5E56]">
                No orders in the current filter view.
              </p>
            ) : (
              <div className="divide-y divide-[#E9DED3]">
                {orders.map((order, idx) => {
                  const items = order.items ?? [];
                  return (
                    <div key={order.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-semibold text-[#777C68] tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-semibold tabular-nums text-[#493D36]">
                            {order.receiptNumber}
                          </span>
                          <span className="text-xs px-2 py-0.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]">
                            {formatBranchLabel(order.branchId)} ·{' '}
                            {formatFulfillmentLabel(order.fulfillmentType)}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-[#493D36] tabular-nums">
                          {formatShortDate(order.scheduledDate)}
                          {order.scheduledTimeSlot ? ` · ${order.scheduledTimeSlot}` : ''}
                        </span>
                      </div>

                      {/* Arrangements */}
                      <div className="bg-[#F7F4EF]/70 border border-[#E9DED3] px-3 py-2 text-xs">
                        <span className="text-[10px] uppercase tracking-[0.14em] text-[#777C68] block mb-1">
                          Arrangements to Prepare
                        </span>
                        {items.length > 0 ? (
                          <ul className="space-y-0.5 font-medium text-[#493D36]">
                            {items.map((item) => (
                              <li key={item.id}>
                                {item.quantity}× {item.productNameSnapshot}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[#6A5E56]">
                            Custom / Studio Arrangement ({formatPhp(order.totalCentavos)})
                          </p>
                        )}
                      </div>

                      {/* Delivery / Pickup & Card Details */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] uppercase tracking-[0.14em] text-[#6A5E56] block">
                            {order.fulfillmentType === 'delivery'
                              ? 'Recipient & Delivery Address'
                              : 'Customer'}
                          </span>
                          <p className="font-medium text-[#493D36]">
                            {order.fulfillmentType === 'delivery'
                              ? order.recipientName || order.customerName || '—'
                              : order.customerName || 'Walk-in Customer'}
                            {(order.recipientPhone || order.customerPhone) && (
                              <span className="font-normal text-[#6A5E56] tabular-nums">
                                {' '}
                                · {order.recipientPhone || order.customerPhone}
                              </span>
                            )}
                          </p>
                          {order.deliveryAddress && (
                            <p className="text-[#493D36]/85 mt-0.5">
                              {order.deliveryAddress}
                            </p>
                          )}
                        </div>

                        <div className="sm:text-right">
                          <span className="text-[10px] uppercase tracking-[0.14em] text-[#6A5E56] block">
                            Rider / Counter Collection
                          </span>
                          {order.balanceDueCentavos > 0 ? (
                            <p className="font-semibold text-[#8F4A43] tabular-nums">
                              COLLECT {formatPhp(order.balanceDueCentavos)}
                            </p>
                          ) : (
                            <p className="font-medium text-[#5D7356]">
                              PAID IN FULL
                            </p>
                          )}
                        </div>
                      </div>

                      {(order.cardMessage || order.notes) && (
                        <div className="text-xs space-y-1 pt-1">
                          {order.cardMessage && (
                            <p className="text-[#493D36]">
                              <span className="text-[#777C68] font-medium">
                                Card Message:
                              </span>{' '}
                              &ldquo;{order.cardMessage}&rdquo;
                            </p>
                          )}
                          {order.notes && (
                            <p className="text-[#6A5E56]">
                              <span className="font-medium">Studio Notes:</span>{' '}
                              {order.notes}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
