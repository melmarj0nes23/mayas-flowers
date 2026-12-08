import { useEffect, useState } from 'react';
import { Check, Copy, Download, Printer, X } from 'lucide-react';
import type { AdminOrder } from '../../types/admin';
import { useBodyScrollLock } from '../../utils/useBodyScrollLock';
import {
  formatBranchLabel,
  formatFulfillmentLabel,
  formatPaymentMethodLabel,
  formatPhp,
  formatShortDate,
} from '../api/adminClient';

interface OrderReceiptModalProps {
  order: AdminOrder;
  onClose: () => void;
}

const BRANCH_META: Record<
  string,
  { name: string; address: string; phone: string; hours: string }
> = {
  calaca: {
    name: 'Calaca, Batangas Studio',
    address: 'San Rafael St., Poblacion 3, Calaca, Batangas, 4212',
    phone: '0952 407 2418',
    hours: 'Mon – Sun, 8:00 AM – 7:00 PM',
  },
  lemery: {
    name: 'Lemery, Batangas Studio',
    address: '66 General Luna St., Lemery, Batangas, 4209',
    phone: '0917 821 3659',
    hours: 'Mon – Sun, 8:00 AM – 7:00 PM',
  },
};

function formatReceiptPaymentStatus(status: AdminOrder['paymentStatus']): string {
  switch (status) {
    case 'paid':
      return 'PAID IN FULL';
    case 'partially_paid':
      return 'PARTIALLY PAID';
    case 'deposit_paid':
      return 'DEPOSIT PAID';
    case 'pending_verification':
      return 'PENDING VERIFICATION';
    case 'refunded':
      return 'REFUNDED';
    case 'voided':
      return 'VOIDED';
    default:
      return 'UNPAID';
  }
}

function resolvePaymentMethodText(order: AdminOrder): string {
  if (order.paymentMethod) {
    return formatPaymentMethodLabel(order.paymentMethod);
  }
  const verified = (order.payments ?? []).find(
    (p) => p.verificationStatus === 'verified'
  );
  if (verified) {
    return formatPaymentMethodLabel(verified.paymentMethod);
  }
  const latest = (order.payments ?? [])[0];
  if (latest) {
    return formatPaymentMethodLabel(latest.paymentMethod);
  }
  return '—';
}

function buildTrackingUrl(receiptNumber: string): string {
  const origin =
    typeof window !== 'undefined' &&
    window.location.origin &&
    !window.location.origin.includes('localhost')
      ? window.location.origin
      : 'https://mayas-flowers.cc';
  return `${origin}/track?receipt=${encodeURIComponent(receiptNumber)}`;
}

function buildPlainTextReceipt(order: AdminOrder): string {
  const branch = BRANCH_META[order.branchId] ?? BRANCH_META.calaca;
  const paymentMethod = resolvePaymentMethodText(order);
  const trackingUrl = buildTrackingUrl(order.receiptNumber);

  const lines: string[] = [
    "MAYA'S FLOWER SHOP",
    'Make Every Moment Bloom',
    `${branch.name}`,
    `${branch.address} · ${branch.phone}`,
    '--------------------------------',
    `OFFICIAL RECEIPT: ${order.receiptNumber}`,
    `Date Issued: ${formatShortDate(order.createdAt)}`,
    `Fulfillment: ${formatFulfillmentLabel(order.fulfillmentType)}`,
  ];

  if (order.scheduledDate) {
    lines.push(
      `Schedule: ${formatShortDate(order.scheduledDate)}${
        order.scheduledTimeSlot ? ` (${order.scheduledTimeSlot})` : ''
      }`
    );
  } else if (order.scheduledTimeSlot) {
    lines.push(`Time Window: ${order.scheduledTimeSlot}`);
  }

  if (order.customerName) {
    lines.push(`Customer: ${order.customerName}`);
  }
  if (
    order.recipientName &&
    order.recipientName.toLowerCase() !== (order.customerName || '').toLowerCase()
  ) {
    lines.push(`Recipient: ${order.recipientName}`);
  }
  if (order.deliveryAddress) {
    lines.push(`Delivery Address: ${order.deliveryAddress}`);
  }

  lines.push('--------------------------------');
  const items = order.items ?? [];
  if (items.length > 0) {
    for (const item of items) {
      lines.push(
        `${item.quantity}x ${item.productNameSnapshot} — ${formatPhp(item.lineTotalCentavos)}`
      );
    }
  } else {
    lines.push(
      `Studio Floral Arrangement — ${formatPhp(order.subtotalCentavos || order.totalCentavos)}`
    );
  }

  lines.push('--------------------------------');
  if (order.deliveryFeeCentavos > 0) {
    lines.push(`Subtotal: ${formatPhp(order.subtotalCentavos)}`);
    lines.push(`Delivery Fee: ${formatPhp(order.deliveryFeeCentavos)}`);
  }
  lines.push(`TOTAL: ${formatPhp(order.totalCentavos)}`);
  lines.push(`Amount Paid: ${formatPhp(order.amountPaidCentavos)}`);
  if (order.balanceDueCentavos > 0) {
    lines.push(`Balance Due: ${formatPhp(order.balanceDueCentavos)}`);
  }
  lines.push(`Payment Status: ${formatReceiptPaymentStatus(order.paymentStatus)}`);
  if (paymentMethod !== '—') {
    lines.push(`Payment Method: ${paymentMethod}`);
  }

  if (order.cardMessage) {
    lines.push('--------------------------------');
    lines.push(`Card Message: "${order.cardMessage}"`);
  }

  lines.push('--------------------------------');
  lines.push(`Track your order live: ${trackingUrl}`);
  lines.push("Thank you for choosing Maya's Flower Shop!");

  return lines.join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadReceiptLogo(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = '/assets/maya-logo.png';
  });
}

async function downloadReceiptPng(order: AdminOrder): Promise<void> {
  const logoImg = await loadReceiptLogo();
  const branch = BRANCH_META[order.branchId] ?? BRANCH_META.calaca;
  const paymentMethod = resolvePaymentMethodText(order);
  const trackingUrl = buildTrackingUrl(order.receiptNumber);
  const items = order.items ?? [];

  const scale = 2;
  const width = 640;
  const padX = 48;
  const contentW = width - padX * 2;

  // Measure dynamic height first
  const probe = document.createElement('canvas').getContext('2d');
  if (!probe) return;
  probe.font = '14px "DM Sans", system-ui, sans-serif';

  const addressLines = order.deliveryAddress
    ? wrapCanvasText(probe, order.deliveryAddress, contentW - 140)
    : [];
  const cardLines = order.cardMessage
    ? wrapCanvasText(probe, `"${order.cardMessage}"`, contentW - 32)
    : [];
  const itemRows = Math.max(1, items.length);

  const estimatedHeight =
    420 +
    itemRows * 38 +
    (order.deliveryFeeCentavos > 0 ? 28 : 0) +
    (order.balanceDueCentavos > 0 ? 30 : 0) +
    addressLines.length * 20 +
    (cardLines.length > 0 ? 54 + cardLines.length * 20 : 0) +
    150;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = estimatedHeight * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Outer ivory background
  ctx.fillStyle = '#F7F4EF';
  ctx.fillRect(0, 0, width, estimatedHeight);

  // White receipt stationery card
  const cardInset = 20;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(
    cardInset,
    cardInset,
    width - cardInset * 2,
    estimatedHeight - cardInset * 2
  );
  ctx.strokeStyle = '#E9DED3';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    cardInset + 0.5,
    cardInset + 0.5,
    width - cardInset * 2 - 1,
    estimatedHeight - cardInset * 2 - 1
  );

  let y = 56;

  // Brand Header (Logo on the left, text block beside it)
  const logoSize = 62;
  const headerTextX = logoImg ? padX + logoSize + 16 : width / 2;

  if (logoImg) {
    const logoX = padX;
    const logoY = y + 4;
    const cx = logoX + logoSize / 2;
    const cy = logoY + logoSize / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
    ctx.restore();

    ctx.strokeStyle = '#E9DED3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, logoSize / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.textAlign = logoImg ? 'left' : 'center';
  ctx.fillStyle = '#777C68';
  ctx.font = '600 11px "DM Sans", system-ui, sans-serif';
  ctx.fillText('OFFICIAL STUDIO RECEIPT', headerTextX, y + 6);
  y += 30;

  ctx.fillStyle = '#493D36';
  ctx.font = '400 28px "Cormorant Garamond", Georgia, serif';
  ctx.fillText("Maya's Flower Shop", headerTextX, y);
  y += 20;

  ctx.fillStyle = '#6A5E56';
  ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${branch.name} · ${branch.phone}`, headerTextX, y);
  y += 17;
  ctx.fillText(branch.address, headerTextX, y);
  y += 24;

  // Rule
  const drawRule = (topY: number, color = '#E9DED3') => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, topY);
    ctx.lineTo(width - padX, topY);
    ctx.stroke();
  };

  drawRule(y);
  y += 26;

  // Receipt Number & Payment Badge row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6A5E56';
  ctx.font = '600 10px "DM Sans", system-ui, sans-serif';
  ctx.fillText('RECEIPT NUMBER', padX, y);

  ctx.textAlign = 'right';
  ctx.fillText('PAYMENT STATUS', width - padX, y);
  y += 22;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#493D36';
  ctx.font = '600 20px "DM Sans", system-ui, sans-serif';
  ctx.fillText(order.receiptNumber, padX, y);

  ctx.textAlign = 'right';
  ctx.fillStyle =
    order.paymentStatus === 'paid'
      ? '#4E6B47'
      : order.paymentStatus === 'partially_paid'
        ? '#8B6229'
        : '#8F4A43';
  ctx.font = '700 13px "DM Sans", system-ui, sans-serif';
  ctx.fillText(formatReceiptPaymentStatus(order.paymentStatus), width - padX, y);
  y += 24;

  drawRule(y);
  y += 24;

  // Details key-value rows
  const drawMetaRow = (label: string, value: string) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6A5E56';
    ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText(label, padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#493D36';
    ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
    ctx.fillText(value, width - padX, y);
    y += 22;
  };

  drawMetaRow('Date Issued', formatShortDate(order.createdAt));
  drawMetaRow(
    'Customer',
    order.customerName ||
      (order.fulfillmentType === 'walk_in'
        ? 'Walk-in Customer'
        : 'Studio Customer')
  );
  if (
    order.recipientName &&
    order.recipientName.toLowerCase() !== (order.customerName || '').toLowerCase()
  ) {
    drawMetaRow('Recipient', order.recipientName);
  }
  drawMetaRow(
    'Fulfillment',
    `${formatBranchLabel(order.branchId)} · ${formatFulfillmentLabel(order.fulfillmentType)}`
  );
  if (order.scheduledDate || order.scheduledTimeSlot) {
    const sched = [
      order.scheduledDate ? formatShortDate(order.scheduledDate) : '',
      order.scheduledTimeSlot || '',
    ]
      .filter(Boolean)
      .join(' · ');
    drawMetaRow('Schedule', sched);
  }
  if (paymentMethod !== '—') {
    drawMetaRow('Payment Method', paymentMethod);
  }
  if (addressLines.length > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6A5E56';
    ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Delivery Address', padX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#493D36';
    ctx.font = '500 13px "DM Sans", system-ui, sans-serif';
    for (const line of addressLines) {
      ctx.fillText(line, width - padX, y);
      y += 20;
    }
    y += 4;
  }

  y += 6;
  drawRule(y);
  y += 22;

  // Items Header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6A5E56';
  ctx.font = '600 10px "DM Sans", system-ui, sans-serif';
  ctx.fillText('ARRANGEMENTS', padX, y);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', width - padX, y);
  y += 22;

  if (items.length > 0) {
    for (const item of items) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#493D36';
      ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
      ctx.fillText(item.productNameSnapshot, padX, y);

      ctx.textAlign = 'right';
      ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
      ctx.fillText(formatPhp(item.lineTotalCentavos), width - padX, y);

      y += 16;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6A5E56';
      ctx.font = '400 11px "DM Sans", system-ui, sans-serif';
      ctx.fillText(
        `${item.quantity} × ${formatPhp(item.unitPriceCentavos)}`,
        padX,
        y
      );
      y += 22;
    }
  } else {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#493D36';
    ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Studio Floral Arrangement', padX, y);
    ctx.textAlign = 'right';
    ctx.fillText(
      formatPhp(order.subtotalCentavos || order.totalCentavos),
      width - padX,
      y
    );
    y += 28;
  }

  drawRule(y);
  y += 24;

  // Totals
  if (order.deliveryFeeCentavos > 0) {
    drawMetaRow('Subtotal', formatPhp(order.subtotalCentavos));
    drawMetaRow('Delivery Fee', formatPhp(order.deliveryFeeCentavos));
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#493D36';
  ctx.font = '700 16px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Total Amount', padX, y);
  ctx.textAlign = 'right';
  ctx.fillText(formatPhp(order.totalCentavos), width - padX, y);
  y += 24;

  drawMetaRow('Amount Paid', formatPhp(order.amountPaidCentavos));

  if (order.balanceDueCentavos > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8F4A43';
    ctx.font = '700 14px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Balance Due', padX, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatPhp(order.balanceDueCentavos), width - padX, y);
    y += 24;
  }

  if (cardLines.length > 0) {
    y += 8;
    const boxH = 32 + cardLines.length * 20;
    ctx.fillStyle = '#F7F4EF';
    ctx.fillRect(padX, y, contentW, boxH);
    ctx.strokeStyle = '#E9DED3';
    ctx.strokeRect(padX + 0.5, y + 0.5, contentW - 1, boxH - 1);
    y += 20;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#777C68';
    ctx.font = '600 10px "DM Sans", system-ui, sans-serif';
    ctx.fillText('CARD MESSAGE', width / 2, y);
    y += 20;
    ctx.fillStyle = '#493D36';
    ctx.font = 'italic 13px "Cormorant Garamond", Georgia, serif';
    for (const line of cardLines) {
      ctx.fillText(line, width / 2, y);
      y += 20;
    }
    y += 14;
  }

  y += 12;
  drawRule(y);
  y += 24;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#777C68';
  ctx.font = '600 10px "DM Sans", system-ui, sans-serif';
  ctx.fillText('TRACK YOUR ORDER ONLINE', width / 2, y);
  y += 18;
  ctx.fillStyle = '#493D36';
  ctx.font = '500 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(trackingUrl, width / 2, y);
  y += 24;
  ctx.fillStyle = '#6A5E56';
  ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText("Thank you for letting Maya's Flower Shop make your moment bloom.", width / 2, y);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `Maya-Receipt-${order.receiptNumber}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function OrderReceiptModal({ order, onClose }: OrderReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  useBodyScrollLock(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const branch = BRANCH_META[order.branchId] ?? BRANCH_META.calaca;
  const paymentMethod = resolvePaymentMethodText(order);
  const trackingUrl = buildTrackingUrl(order.receiptNumber);

  const handleCopyText = async () => {
    const text = buildPlainTextReceipt(order);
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

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-[#493D36]/50 maya-no-print"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-xl max-h-[92dvh] overflow-y-auto overscroll-contain bg-[#F7F4EF] border border-[#E9DED3] shadow-xl">
        {/* Top Action Toolbar */}
        <div className="sticky top-0 z-10 bg-[#FFFFFF] border-b border-[#E9DED3] px-3.5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 maya-no-print">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68]">
                Client Receipt
              </p>
              <p className="text-sm font-medium text-[#493D36] tabular-nums truncate">
                {order.receiptNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="sm:hidden p-1.5 -mr-1 text-[#6A5E56] hover:text-[#493D36] shrink-0"
              aria-label="Close receipt preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void downloadReceiptPng(order)}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-[#493D36] text-[#F7F4EF] text-[11px] sm:text-xs font-medium hover:bg-[#3A302A] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span>PNG</span>
              <span className="hidden sm:inline">Image</span>
            </button>
            <button
              type="button"
              onClick={handleCopyText}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] text-[11px] sm:text-xs font-medium hover:border-[#493D36] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5D7356] shrink-0" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Copy</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-1.5 bg-white border border-[#E9DED3] text-[#493D36] text-[11px] sm:text-xs font-medium hover:bg-[#F7F4EF] transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex p-1.5 text-[#6A5E56] hover:text-[#493D36]"
              aria-label="Close receipt preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Stationery Receipt Sheet */}
        <div className="p-3 sm:p-6">
          <div className="maya-printable-receipt bg-white border border-[#E9DED3] p-4 sm:p-8 space-y-5 sm:space-y-6 text-[#493D36]">
            {/* Brand Header */}
            <div className="flex items-center gap-4 border-b border-[#E9DED3] pb-5">
              <img
                src="/assets/maya-logo.png"
                alt="Maya's Flower Shop logo"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border border-[#E9DED3] shrink-0"
              />
              <div className="min-w-0 text-left">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#777C68] mb-0.5">
                  Official Studio Receipt
                </p>
                <h2 className="font-serif text-2xl sm:text-3xl text-[#493D36] font-normal leading-tight">
                  Maya&apos;s Flower Shop
                </h2>
                <p className="text-xs text-[#6A5E56] mt-1">
                  {branch.name} · {branch.phone}
                </p>
                <p className="text-xs text-[#6A5E56]">{branch.address}</p>
              </div>
            </div>

            {/* Receipt Number & Status */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9DED3] pb-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#6A5E56]">
                  Receipt Number
                </p>
                <p className="text-lg font-semibold tabular-nums text-[#493D36]">
                  {order.receiptNumber}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#6A5E56]">
                  Payment Status
                </p>
                <p
                  className={`text-xs font-semibold tracking-[0.14em] uppercase ${
                    order.paymentStatus === 'paid'
                      ? 'text-[#4E6B47]'
                      : order.paymentStatus === 'partially_paid' ||
                          order.paymentStatus === 'deposit_paid'
                        ? 'text-[#8B6229]'
                        : 'text-[#8F4A43]'
                  }`}
                >
                  {formatReceiptPaymentStatus(order.paymentStatus)}
                </p>
              </div>
            </div>

            {/* Order Metadata */}
            <div className="space-y-2 text-sm border-b border-[#E9DED3] pb-4">
              <div className="flex justify-between gap-4">
                <span className="text-[#6A5E56]">Date Issued</span>
                <span className="font-medium text-right">
                  {formatShortDate(order.createdAt)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6A5E56]">Customer</span>
                <span className="font-medium text-right">
                  {order.customerName ||
                    (order.fulfillmentType === 'walk_in'
                      ? 'Walk-in Customer'
                      : 'Studio Customer')}
                </span>
              </div>
              {order.recipientName &&
                order.recipientName.toLowerCase() !==
                  (order.customerName || '').toLowerCase() && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#6A5E56]">Recipient</span>
                    <span className="font-medium text-right">
                      {order.recipientName}
                    </span>
                  </div>
                )}
              <div className="flex justify-between gap-4">
                <span className="text-[#6A5E56]">Fulfillment</span>
                <span className="font-medium text-right">
                  {formatBranchLabel(order.branchId)} ·{' '}
                  {formatFulfillmentLabel(order.fulfillmentType)}
                </span>
              </div>
              {(order.scheduledDate || order.scheduledTimeSlot) && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6A5E56]">Schedule</span>
                  <span className="font-medium text-right">
                    {[
                      order.scheduledDate
                        ? formatShortDate(order.scheduledDate)
                        : '',
                      order.scheduledTimeSlot || '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </div>
              )}
              {order.deliveryAddress && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6A5E56] shrink-0">Delivery Address</span>
                  <span className="font-medium text-right min-w-0 break-words">
                    {order.deliveryAddress}
                  </span>
                </div>
              )}
              {paymentMethod !== '—' && (
                <div className="flex justify-between gap-4">
                  <span className="text-[#6A5E56]">Payment Method</span>
                  <span className="font-medium text-right">{paymentMethod}</span>
                </div>
              )}
            </div>

            {/* Line Items */}
            <div className="border-b border-[#E9DED3] pb-4">
              <div className="flex justify-between text-[10px] uppercase tracking-[0.16em] text-[#6A5E56] mb-3">
                <span>Arrangements</span>
                <span>Amount</span>
              </div>
              {(order.items ?? []).length > 0 ? (
                <div className="space-y-3 text-sm">
                  {(order.items ?? []).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4"
                    >
                      <div>
                        <p className="font-medium text-[#493D36]">
                          {item.productNameSnapshot}
                        </p>
                        <p className="text-xs text-[#6A5E56] tabular-nums">
                          {item.quantity} &times;{' '}
                          {formatPhp(item.unitPriceCentavos)}
                        </p>
                      </div>
                      <span className="font-medium tabular-nums shrink-0">
                        {formatPhp(item.lineTotalCentavos)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">Studio Floral Arrangement</span>
                  <span className="font-medium tabular-nums">
                    {formatPhp(order.subtotalCentavos || order.totalCentavos)}
                  </span>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="space-y-2 text-sm">
              {order.deliveryFeeCentavos > 0 && (
                <>
                  <div className="flex justify-between text-[#6A5E56]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatPhp(order.subtotalCentavos)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#6A5E56]">
                    <span>Delivery Fee</span>
                    <span className="tabular-nums">
                      {formatPhp(order.deliveryFeeCentavos)}
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-base font-semibold text-[#493D36] pt-1">
                <span>Total Amount</span>
                <span className="tabular-nums">
                  {formatPhp(order.totalCentavos)}
                </span>
              </div>
              <div className="flex justify-between text-[#5D7356]">
                <span>Amount Paid</span>
                <span className="tabular-nums font-medium">
                  {formatPhp(order.amountPaidCentavos)}
                </span>
              </div>
              {order.balanceDueCentavos > 0 && (
                <div className="flex justify-between text-[#8F4A43] font-semibold pt-1 border-t border-[#E9DED3]">
                  <span>Balance Due</span>
                  <span className="tabular-nums">
                    {formatPhp(order.balanceDueCentavos)}
                  </span>
                </div>
              )}
            </div>

            {/* Card Message */}
            {order.cardMessage && (
              <div className="bg-[#F7F4EF] border border-[#E9DED3] p-4 text-center">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#777C68] mb-1">
                  Card Message
                </p>
                <p className="font-serif italic text-base text-[#493D36]">
                  &ldquo;{order.cardMessage}&rdquo;
                </p>
              </div>
            )}

            {/* Tracking Link Footer */}
            <div className="pt-4 border-t border-[#E9DED3] text-center space-y-1">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#777C68]">
                Track Your Order Online
              </p>
              <p className="text-xs font-medium text-[#493D36] break-all">
                {trackingUrl}
              </p>
              <p className="text-xs text-[#6A5E56] pt-1">
                Thank you for choosing Maya&apos;s Flower Shop.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
