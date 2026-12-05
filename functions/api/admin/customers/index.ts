import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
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
import { mapCustomerRow, type DbCustomerRow } from '../../../lib/mappers';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const url = new URL(context.request.url);
  const q = cleanString(url.searchParams.get('q') ?? '', 120);

  const whereClause = q
    ? 'WHERE c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?'
    : '';
  const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];

  const result = await db
    .prepare(
      `SELECT
        c.*,
        COUNT(o.id) AS orders_count,
        COALESCE(SUM(o.amount_paid_centavos), 0) AS total_spent_centavos
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id AND o.order_status != 'cancelled'
       ${whereClause}
       GROUP BY c.id
       ORDER BY c.created_at DESC
       LIMIT 200`
    )
    .bind(...params)
    .all<DbCustomerRow>();

  return jsonOk({
    customers: (result.results ?? []).map(mapCustomerRow),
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
    name?: unknown;
    email?: unknown;
    phone?: unknown;
    preferredBranchId?: unknown;
    address?: unknown;
    notes?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const name = cleanString(body.name, 160);
  const email = cleanString(body.email, 200).toLowerCase();
  const phone = cleanNullableString(body.phone, 40);
  const preferredBranchId = isValidBranchId(body.preferredBranchId)
    ? body.preferredBranchId
    : null;
  const address = cleanNullableString(body.address, 400);
  const notes = cleanNullableString(body.notes, 800);

  if (!name || !email || !isValidEmail(email)) {
    return jsonError('Customer name and valid email are required.', 400);
  }

  const dup = await db
    .prepare('SELECT id FROM customers WHERE lower(email) = ?')
    .bind(email)
    .first<{ id: string }>();
  if (dup) {
    return jsonError('A customer with this email already exists.', 409, 'DUPLICATE_EMAIL');
  }

  const customerId = newId();
  await db
    .prepare(
      `INSERT INTO customers (id, name, email, phone, preferred_branch_id, address, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(customerId, name, email, phone, preferredBranchId, address, notes)
    .run();

  await writeAuditLog(db, {
    branchId: preferredBranchId,
    action: 'customer_created',
    entityType: 'customer',
    entityId: customerId,
    summary: `Added customer ${name} (${email}).`,
  });

  const created = await db
    .prepare('SELECT *, 0 AS orders_count, 0 AS total_spent_centavos FROM customers WHERE id = ?')
    .bind(customerId)
    .first<DbCustomerRow>();

  return jsonOk({ customer: created ? mapCustomerRow(created) : null }, 201);
};
