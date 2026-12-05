import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import {
  mapOrderHistoryRow,
  mapOrderItemRow,
  mapOrderRow,
  mapPaymentRow,
  type DbOrderHistoryRow,
  type DbOrderItemRow,
  type DbOrderRow,
  type DbPaymentRow,
} from '../../../lib/mappers';

const VALID_ORDER_STATUSES = new Set([
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
]);

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const orderId = context.params.id;
  if (!orderId) {
    return jsonError('Order ID is required.', 400);
  }

  const orderRow = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();
  if (!orderRow) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  const [itemsRes, historyRes, paymentsRes] = await Promise.all([
    db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY created_at ASC')
      .bind(orderId)
      .all<DbOrderItemRow>(),
    db
      .prepare(
        'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at DESC'
      )
      .bind(orderId)
      .all<DbOrderHistoryRow>(),
    db
      .prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC')
      .bind(orderId)
      .all<DbPaymentRow>(),
  ]);

  const order = mapOrderRow(orderRow);
  order.items = (itemsRes.results ?? []).map(mapOrderItemRow);
  order.history = (historyRes.results ?? []).map(mapOrderHistoryRow);
  order.payments = (paymentsRes.results ?? []).map(mapPaymentRow);

  return jsonOk({ order });
};

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const orderId = context.params.id;
  if (!orderId) {
    return jsonError('Order ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();
  if (!existing) {
    return jsonError('Order not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{
    orderStatus?: unknown;
    statusNote?: unknown;
    notes?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const nextStatus =
    typeof body.orderStatus === 'string' &&
    VALID_ORDER_STATUSES.has(body.orderStatus)
      ? body.orderStatus
      : existing.order_status;

  const statusNote = cleanNullableString(body.statusNote, 400);
  const nextNotes =
    body.notes !== undefined
      ? cleanNullableString(body.notes, 800)
      : existing.notes;

  const statements = [
    db
      .prepare(
        `UPDATE orders
         SET order_status = ?, notes = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
      .bind(nextStatus, nextNotes, orderId),
  ];

  if (nextStatus !== existing.order_status) {
    statements.push(
      db
        .prepare(
          `INSERT INTO order_status_history (id, order_id, from_status, to_status, note)
           VALUES (?, ?, ?, ?, ?)`
        )
        .bind(
          newId(),
          orderId,
          existing.order_status,
          nextStatus,
          statusNote ?? `Status updated to ${nextStatus.replace(/_/g, ' ')}.`
        )
    );
  }

  await db.batch(statements);

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: 'order_updated',
    entityType: 'order',
    entityId: orderId,
    summary: `Order ${existing.receipt_number} status ${existing.order_status} -> ${nextStatus}.`,
  });

  const updated = await db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .bind(orderId)
    .first<DbOrderRow>();

  return jsonOk({ order: updated ? mapOrderRow(updated) : null });
};
