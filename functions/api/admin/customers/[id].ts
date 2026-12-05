import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import {
  mapCustomerRow,
  mapOrderRow,
  type DbCustomerRow,
  type DbOrderRow,
} from '../../../lib/mappers';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const customerId = context.params.id;
  if (!customerId) {
    return jsonError('Customer ID is required.', 400);
  }

  const customerRow = await db
    .prepare(
      `SELECT
        c.*,
        COUNT(o.id) AS orders_count,
        COALESCE(SUM(o.amount_paid_centavos), 0) AS total_spent_centavos
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id AND o.order_status != 'cancelled'
       WHERE c.id = ?
       GROUP BY c.id`
    )
    .bind(customerId)
    .first<DbCustomerRow>();

  if (!customerRow) {
    return jsonError('Customer not found.', 404, 'NOT_FOUND');
  }

  const ordersRes = await db
    .prepare(
      `SELECT * FROM orders
       WHERE customer_id = ?
       ORDER BY created_at DESC
       LIMIT 50`
    )
    .bind(customerId)
    .all<DbOrderRow>();

  return jsonOk({
    customer: mapCustomerRow(customerRow),
    orders: (ordersRes.results ?? []).map(mapOrderRow),
  });
};

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const customerId = context.params.id;
  if (!customerId) {
    return jsonError('Customer ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM customers WHERE id = ?')
    .bind(customerId)
    .first<DbCustomerRow>();
  if (!existing) {
    return jsonError('Customer not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{
    name?: unknown;
    phone?: unknown;
    preferredBranchId?: unknown;
    address?: unknown;
    notes?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const name =
    body.name !== undefined ? cleanString(body.name, 160) : existing.name;
  if (!name) {
    return jsonError('Customer name cannot be empty.', 400);
  }

  const phone =
    body.phone !== undefined
      ? cleanNullableString(body.phone, 40)
      : existing.phone;
  const preferredBranchId =
    body.preferredBranchId !== undefined
      ? isValidBranchId(body.preferredBranchId)
        ? body.preferredBranchId
        : null
      : existing.preferred_branch_id;
  const address =
    body.address !== undefined
      ? cleanNullableString(body.address, 400)
      : existing.address;
  const notes =
    body.notes !== undefined
      ? cleanNullableString(body.notes, 800)
      : existing.notes;

  await db
    .prepare(
      `UPDATE customers SET
        name = ?, phone = ?, preferred_branch_id = ?, address = ?, notes = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(name, phone, preferredBranchId, address, notes, customerId)
    .run();

  await writeAuditLog(db, {
    branchId: preferredBranchId,
    action: 'customer_updated',
    entityType: 'customer',
    entityId: customerId,
    summary: `Updated customer ${name}.`,
  });

  const updated = await db
    .prepare(
      `SELECT
        c.*,
        COUNT(o.id) AS orders_count,
        COALESCE(SUM(o.amount_paid_centavos), 0) AS total_spent_centavos
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id AND o.order_status != 'cancelled'
       WHERE c.id = ?
       GROUP BY c.id`
    )
    .bind(customerId)
    .first<DbCustomerRow>();

  return jsonOk({ customer: updated ? mapCustomerRow(updated) : null });
};
