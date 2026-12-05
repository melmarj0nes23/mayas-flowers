import { writeAuditLog } from '../../../../lib/audit';
import { requireAdminAuth } from '../../../../lib/auth';
import {
  cleanNullableString,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../../lib/cloudflare';
import { mapPaymentRow, type DbPaymentRow } from '../../../../lib/mappers';
import { reconcileOrderPayments } from '../../../../lib/reconcile';

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const paymentId = context.params.id;
  if (!paymentId) {
    return jsonError('Payment ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM payments WHERE id = ?')
    .bind(paymentId)
    .first<DbPaymentRow>();
  if (!existing) {
    return jsonError('Payment not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{
    decision?: unknown;
    rejectionReason?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const decision = body.decision;
  if (decision !== 'verified' && decision !== 'rejected') {
    return jsonError('Decision must be "verified" or "rejected".', 400);
  }

  const rejectionReason =
    decision === 'rejected'
      ? cleanNullableString(body.rejectionReason, 300) ?? 'Rejected during verification.'
      : null;
  const verifiedAt = decision === 'verified' ? new Date().toISOString() : null;

  await db
    .prepare(
      `UPDATE payments SET
        verification_status = ?,
        rejection_reason = ?,
        verified_at = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(decision, rejectionReason, verifiedAt, paymentId)
    .run();

  await reconcileOrderPayments(db, existing.order_id);

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: `payment_${decision}`,
    entityType: 'payment',
    entityId: paymentId,
    summary: `Payment ${paymentId} marked ${decision}.`,
  });

  const updated = await db
    .prepare(
      `SELECT p.*, o.receipt_number, o.customer_name
       FROM payments p
       LEFT JOIN orders o ON o.id = p.order_id
       WHERE p.id = ?`
    )
    .bind(paymentId)
    .first<DbPaymentRow>();

  return jsonOk({ payment: updated ? mapPaymentRow(updated) : null });
};
