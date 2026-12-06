import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import { ensureD1Schema } from '../../../lib/bootstrapSchema';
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
} from '../../../lib/cloudflare';
import { mapInquiryRow, type DbInquiryRow } from '../../../lib/mappers';

const VALID_INQUIRY_STATUSES = new Set([
  'new',
  'in_progress',
  'quoted',
  'closed',
]);

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  await ensureD1Schema(db);
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const branchParam = url.searchParams.get('branchId');
  const statusParam = url.searchParams.get('status');

  const conditions: string[] = ['1 = 1'];
  const params: unknown[] = [];

  if (isValidBranchId(branchParam)) {
    conditions.push('branch_id = ?');
    params.push(branchParam);
  }
  if (statusParam && VALID_INQUIRY_STATUSES.has(statusParam)) {
    conditions.push('status = ?');
    params.push(statusParam);
  }

  const result = await db
    .prepare(
      `SELECT * FROM inquiries
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 150`
    )
    .bind(...params)
    .all<DbInquiryRow>();

  return jsonOk({
    inquiries: (result.results ?? []).map(mapInquiryRow),
  });
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  await ensureD1Schema(db);
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const body = await parseJsonBody<{
    branchId?: unknown;
    customerName?: unknown;
    email?: unknown;
    phone?: unknown;
    occasion?: unknown;
    preferredDate?: unknown;
    targetBudget?: unknown;
    message?: unknown;
    staffNotes?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  if (!isValidBranchId(body.branchId)) {
    return jsonError('Valid branchId is required.', 400);
  }

  const customerName = cleanString(body.customerName, 160);
  const email = cleanString(body.email, 200).toLowerCase();
  const phone = cleanNullableString(body.phone, 40);
  const occasion = cleanNullableString(body.occasion, 80);
  const preferredDate = cleanNullableString(body.preferredDate, 40);
  const targetBudget = cleanNullableString(body.targetBudget, 80);
  const message = cleanString(body.message, 1500);
  const staffNotes = cleanNullableString(body.staffNotes, 800);

  const phoneDigits = (phone ?? '').replace(/\D/g, '');
  if (!customerName || !message || (phoneDigits.length < 7 && (!email || !isValidEmail(email)))) {
    return jsonError(
      'Customer name, mobile number (or email), and inquiry message are required.',
      400
    );
  }
  if (email && !isValidEmail(email)) {
    return jsonError('Please enter a valid email address or leave it blank.', 400);
  }

  const inquiryId = newId();
  await db
    .prepare(
      `INSERT INTO inquiries (
        id, branch_id, customer_name, email, phone, occasion,
        preferred_date, target_budget, message, status, staff_notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)`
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
      message,
      staffNotes
    )
    .run();

  await writeAuditLog(db, {
    branchId: body.branchId,
    action: 'inquiry_created',
    entityType: 'inquiry',
    entityId: inquiryId,
    summary: `Logged inquiry from ${customerName}.`,
  });

  const created = await db
    .prepare('SELECT * FROM inquiries WHERE id = ?')
    .bind(inquiryId)
    .first<DbInquiryRow>();

  return jsonOk({ inquiry: created ? mapInquiryRow(created) : null }, 201);
};
