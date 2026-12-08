import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapPaymentRow, type DbPaymentRow } from '../../../lib/mappers';
import { sanitizePositiveCentavos } from '../../../lib/money';
import { reconcileOrderPayments } from '../../../lib/reconcile';

const VALID_METHODS = new Set(['cash', 'gcash', 'bank_transfer']);
const VALID_KINDS = new Set(['deposit', 'partial', 'full', 'balance']);
const VALID_STATUSES = new Set([
  'pending_verification',
  'verified',
  'rejected',
]);

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const branchParam = url.searchParams.get('branchId');
  const statusParam = url.searchParams.get('status');

  const conditions: string[] = [
    "o.payment_status IN ('paid', 'partially_paid', 'deposit_paid')",
    "o.order_status != 'cancelled'",
  ];
  const params: unknown[] = [];

  if (isValidBranchId(branchParam)) {
    conditions.push('p.branch_id = ?');
    params.push(branchParam);
  }
  if (statusParam && VALID_STATUSES.has(statusParam)) {
    conditions.push('p.verification_status = ?');
    params.push(statusParam);
  }

  const result = await db
    .prepare(
      `SELECT p.*, o.receipt_number, o.customer_name
       FROM payments p
       INNER JOIN orders o ON o.id = p.order_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY p.created_at DESC
       LIMIT 150`
    )
    .bind(...params)
    .all<DbPaymentRow>();

  return jsonOk({
    payments: (result.results ?? []).map(mapPaymentRow),
  });
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const body = await parseJsonBody<{
    orderId?: unknown;
    paymentMethod?: unknown;
    paymentKind?: unknown;
    amountCentavos?: unknown;
    referenceNumber?: unknown;
    notes?: unknown;
    verifyCashImmediately?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const orderId = cleanString(body.orderId, 120);
  if (!orderId) {
    return jsonError('orderId is required.', 400);
  }

  const order = await db
    .prepare('SELECT id, branch_id, receipt_number FROM orders WHERE id = ?')
    .bind(orderId)
    .first<{ id: string; branch_id: string; receipt_number: string }>();
  if (!order) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  const paymentMethod =
    typeof body.paymentMethod === 'string' && VALID_METHODS.has(body.paymentMethod)
      ? body.paymentMethod
      : null;
  const paymentKind =
    typeof body.paymentKind === 'string' && VALID_KINDS.has(body.paymentKind)
      ? body.paymentKind
      : null;
  const amountCentavos = sanitizePositiveCentavos(body.amountCentavos);

  if (!paymentMethod || !paymentKind || amountCentavos === null) {
    return jsonError(
      'Valid paymentMethod, paymentKind, and positive amountCentavos are required.',
      400
    );
  }

  const referenceNumber = cleanNullableString(body.referenceNumber, 120);
  const notes = cleanNullableString(body.notes, 500);

  if (paymentMethod !== 'cash' && !referenceNumber) {
    return jsonError(
      'Reference number is required for GCash and Bank Transfer payments.',
      400
    );
  }

  // Never auto-verify non-cash/manual submissions; only counter cash explicitly marked by staff is verified on entry.
  const verifyImmediately =
    paymentMethod === 'cash' && body.verifyCashImmediately === true;
  const verificationStatus = verifyImmediately
    ? 'verified'
    : 'pending_verification';
  const verifiedAt = verifyImmediately ? new Date().toISOString() : null;

  const paymentId = newId();
  await db
    .prepare(
      `INSERT INTO payments (
        id, order_id, branch_id, payment_method, payment_kind,
        amount_centavos, reference_number, verification_status,
        verified_at, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      paymentId,
      orderId,
      order.branch_id,
      paymentMethod,
      paymentKind,
      amountCentavos,
      referenceNumber,
      verificationStatus,
      verifiedAt,
      notes
    )
    .run();

  await reconcileOrderPayments(db, orderId);

  await writeAuditLog(db, {
    branchId: order.branch_id,
    action: 'payment_recorded',
    entityType: 'payment',
    entityId: paymentId,
    summary: `Recorded ${paymentMethod} (${paymentKind}) for ${order.receipt_number} [${verificationStatus}].`,
  });

  const created = await db
    .prepare(
      `SELECT p.*, o.receipt_number, o.customer_name
       FROM payments p
       LEFT JOIN orders o ON o.id = p.order_id
       WHERE p.id = ?`
    )
    .bind(paymentId)
    .first<DbPaymentRow>();

  return jsonOk({ payment: created ? mapPaymentRow(created) : null }, 201);
};
