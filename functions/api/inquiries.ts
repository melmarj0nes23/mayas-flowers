import { writeAuditLog } from '../lib/audit';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  isValidEmail,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../lib/cloudflare';

interface IncomingBagItem {
  name?: unknown;
  quantity?: unknown;
  pricePhp?: unknown;
}

function formatPhpNumber(pesos: number): string {
  return `₱${pesos.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError(
      'Studio inquiry service is temporarily unavailable.',
      503,
      'D1_MISSING'
    );
  }

  const body = await parseJsonBody<{
    branchId?: unknown;
    customerName?: unknown;
    email?: unknown;
    phone?: unknown;
    occasion?: unknown;
    preferredDate?: unknown;
    message?: unknown;
    items?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  if (!isValidBranchId(body.branchId)) {
    return jsonError('Please select a valid branch (Calaca or Lemery).', 400);
  }

  const customerName = cleanString(body.customerName, 160);
  const email = cleanString(body.email, 200).toLowerCase();
  const phone = cleanNullableString(body.phone, 40);
  const occasion = cleanNullableString(body.occasion, 80);
  const preferredDate = cleanNullableString(body.preferredDate, 40);
  const rawMessage = cleanString(body.message, 1200);

  if (!customerName || !email || !isValidEmail(email)) {
    return jsonError('Please provide your name and a valid email address.', 400);
  }

  const sanitizedItems: Array<{ name: string; quantity: number; linePhp: number }> =
    [];
  if (Array.isArray(body.items)) {
    for (const rawItem of body.items.slice(0, 25)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as IncomingBagItem;
      const itemName = cleanString(item.name, 120);
      const qty =
        typeof item.quantity === 'number' && Number.isFinite(item.quantity)
          ? Math.min(99, Math.max(1, Math.trunc(item.quantity)))
          : 0;
      const unitPrice =
        typeof item.pricePhp === 'number' &&
        Number.isFinite(item.pricePhp) &&
        item.pricePhp >= 0
          ? item.pricePhp
          : 0;
      if (itemName && qty > 0) {
        sanitizedItems.push({
          name: itemName,
          quantity: qty,
          linePhp: unitPrice * qty,
        });
      }
    }
  }

  if (!rawMessage && sanitizedItems.length === 0) {
    return jsonError(
      'Please enter a short message or include an arrangement in your bag.',
      400
    );
  }

  const sections: string[] = [];
  if (rawMessage) {
    sections.push(rawMessage);
  }
  if (sanitizedItems.length > 0) {
    const estimatedTotal = sanitizedItems.reduce((sum, i) => sum + i.linePhp, 0);
    const hasCustomPrice = sanitizedItems.some((i) => i.linePhp <= 0);
    const lines = sanitizedItems.map(
      (i) =>
        `- ${i.quantity}x ${i.name} (${i.linePhp > 0 ? formatPhpNumber(i.linePhp) : 'Inquire for Price'})`
    );
    const summaryLabel =
      estimatedTotal > 0
        ? hasCustomPrice
          ? `Bag Selection (Est. ${formatPhpNumber(estimatedTotal)} + Custom Quote):`
          : `Bag Selection (Est. ${formatPhpNumber(estimatedTotal)}):`
        : 'Bag Selection (Price on Inquiry):';
    sections.push(`${summaryLabel}\n${lines.join('\n')}`);
  }

  const finalMessage = sections.join('\n\n').slice(0, 2000);
  const inquiryId = newId();

  await db
    .prepare(
      `INSERT INTO inquiries (
        id, branch_id, customer_name, email, phone, occasion,
        preferred_date, message, status, staff_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL)`
    )
    .bind(
      inquiryId,
      body.branchId,
      customerName,
      email,
      phone,
      occasion,
      preferredDate,
      finalMessage
    )
    .run();

  await writeAuditLog(db, {
    branchId: body.branchId,
    action: 'storefront_inquiry_submitted',
    entityType: 'inquiry',
    entityId: inquiryId,
    summary: `Storefront bag inquiry from ${customerName} (${email}).`,
  });

  return jsonOk(
    {
      inquiryId,
      branchId: body.branchId,
      status: 'new',
    },
    201
  );
};
