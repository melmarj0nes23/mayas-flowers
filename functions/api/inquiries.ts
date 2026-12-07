import { writeAuditLog } from '../lib/audit';
import { ensureD1Schema } from '../lib/bootstrapSchema';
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
import { forwardInquiryToOneDesk } from '../lib/onedesk';
import {
  DEFAULT_EMAIL_BRANCHES,
  sendInquiryConfirmationEmail,
  sendStudioInquiryNotificationEmail,
  type EmailBranchDetails,
} from '../lib/resend';

interface IncomingBagItem {
  name?: unknown;
  quantity?: unknown;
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

  await ensureD1Schema(db);

  const body = await parseJsonBody<{
    branchId?: unknown;
    customerName?: unknown;
    email?: unknown;
    phone?: unknown;
    occasion?: unknown;
    preferredDate?: unknown;
    targetBudget?: unknown;
    message?: unknown;
    items?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  if (!isValidBranchId(body.branchId)) {
    return jsonError('Please select a valid branch (Calaca or Lemery).', 400);
  }
  const branchId = body.branchId;

  const customerName = cleanString(body.customerName, 160);
  const email = cleanString(body.email, 200).toLowerCase();
  const phone = cleanNullableString(body.phone, 40);
  const occasion = cleanNullableString(body.occasion, 80);
  const preferredDate = cleanNullableString(body.preferredDate, 40);
  const targetBudget = cleanNullableString(body.targetBudget, 80);
  const rawMessage = cleanString(body.message, 1200);
  const phoneDigits = (phone ?? '').replace(/\D/g, '');

  if (!customerName || phoneDigits.length < 7) {
    return jsonError('Please provide your name and a valid mobile number.', 400);
  }
  if (email && !isValidEmail(email)) {
    return jsonError('Please enter a valid email address or leave it blank.', 400);
  }

  const sanitizedItems: Array<{ name: string; quantity: number }> = [];
  if (Array.isArray(body.items)) {
    for (const rawItem of body.items.slice(0, 25)) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const item = rawItem as IncomingBagItem;
      const itemName = cleanString(item.name, 120);
      const qty =
        typeof item.quantity === 'number' && Number.isFinite(item.quantity)
          ? Math.min(99, Math.max(1, Math.trunc(item.quantity)))
          : 0;
      if (itemName && qty > 0) {
        sanitizedItems.push({
          name: itemName,
          quantity: qty,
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
    const lines = sanitizedItems.map((i) => `- ${i.quantity}x ${i.name}`);
    sections.push(`Requested Arrangements:\n${lines.join('\n')}`);
  }

  const finalMessage = sections.join('\n\n').slice(0, 2000);
  const inquiryId = newId();

  await db
    .prepare(
      `INSERT INTO inquiries (
        id, branch_id, customer_name, email, phone, occasion,
        preferred_date, target_budget, message, status, staff_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', NULL)`
    )
    .bind(
      inquiryId,
      body.branchId,
      customerName,
      email,
      phone,
      occasion,
      preferredDate,
      targetBudget,
      finalMessage
    )
    .run();

  const contactSummary = [phone, email].filter(Boolean).join(' · ');

  await writeAuditLog(db, {
    branchId,
    action: 'storefront_inquiry_submitted',
    entityType: 'inquiry',
    entityId: inquiryId,
    summary: `Storefront quote inquiry from ${customerName}${
      contactSummary ? ` (${contactSummary})` : ''
    }${targetBudget ? ` · Budget: ${targetBudget}` : ''}.`,
  });

  // Resolve live branch details from D1 for accurate email headers/footer
  let branchDetails: EmailBranchDetails = DEFAULT_EMAIL_BRANCHES[branchId];
  try {
    const branchRow = await db
      .prepare('SELECT id, name, address, hours, phone, email FROM branches WHERE id = ?')
      .bind(branchId)
      .first<{
        id: string;
        name: string;
        address: string;
        hours: string;
        phone: string;
        email: string;
      }>();
    if (branchRow) {
      branchDetails = {
        id: branchId,
        name: branchRow.name || branchDetails.name,
        address: branchRow.address || branchDetails.address,
        hours: branchRow.hours || branchDetails.hours,
        phone: branchRow.phone || branchDetails.phone,
        email: branchRow.email || branchDetails.email,
      };
    }
  } catch {
    // Use default branch contact details if branches lookup fails
  }

  // Send customer confirmation, studio email, and OneDesk unified inbox webhook non-blockingly
  const emailPayload = {
    inquiryId,
    branch: branchDetails,
    customerName,
    customerEmail: email || null,
    phone,
    occasion,
    preferredDate,
    targetBudget,
    customerNotes: rawMessage,
    items: sanitizedItems,
  };

  // Attempt server-side OneDesk forwarding first so we can report delivery status
  // and cleanly avoid duplicates if a browser fallback is needed (e.g. same-account workers.dev block).
  const oneDeskResult = await forwardInquiryToOneDesk(context.env, {
    ...emailPayload,
    finalMessage,
  });

  const backgroundDispatchTask = (async () => {
    const [clientResult, studioResult] = await Promise.all([
      sendInquiryConfirmationEmail(context.env, emailPayload),
      sendStudioInquiryNotificationEmail(context.env, emailPayload),
    ]);

    if (clientResult.ok && email) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_confirmation_email_sent',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Sent inquiry confirmation email to ${email}.`,
      });
    } else if (!clientResult.skipped && email) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_confirmation_email_failed',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Failed to send inquiry confirmation to ${email}: ${clientResult.error ?? 'Unknown error'}`,
      });
    }

    if (studioResult.ok) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_studio_notification_sent',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Sent new inquiry alert email to ${branchDetails.name} studio.`,
      });
    } else if (!studioResult.skipped) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_studio_notification_failed',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Failed to send studio inquiry alert: ${studioResult.error ?? 'Unknown error'}`,
      });
    }

    if (oneDeskResult.ok) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_onedesk_forwarded',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Forwarded inquiry ${inquiryId.slice(0, 8).toUpperCase()} to OneDesk unified inbox.`,
      });
    } else if (!oneDeskResult.skipped) {
      await writeAuditLog(db, {
        branchId,
        action: 'inquiry_onedesk_failed',
        entityType: 'inquiry',
        entityId: inquiryId,
        summary: `Server-side OneDesk forwarding failed (${oneDeskResult.error ?? 'Unknown error'})${
          oneDeskResult.allowClientFallback ? '; browser fallback handed off.' : '.'
        }`,
      });
    }
  })();

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(backgroundDispatchTask);
  } else {
    await backgroundDispatchTask;
  }

  return jsonOk(
    {
      inquiryId,
      branchId,
      status: 'new',
      oneDeskForwarded: oneDeskResult.ok,
      oneDeskFallback: oneDeskResult.allowClientFallback
        ? oneDeskResult.body
        : undefined,
    },
    201
  );
};
