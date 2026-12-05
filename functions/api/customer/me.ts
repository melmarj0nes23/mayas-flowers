import { writeAuditLog } from '../../lib/audit';
import { extractBearerToken } from '../../lib/auth';
import {
  fetchClerkUserProfile,
  verifyClerkSessionToken,
} from '../../lib/clerk';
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
} from '../../lib/cloudflare';
import {
  mapCustomerRow,
  mapOrderRow,
  type DbCustomerRow,
  type DbOrderRow,
} from '../../lib/mappers';

async function authenticateClerkCustomer(
  request: Request,
  env: Parameters<PagesFunction>[0]['env']
) {
  if (!env.CLERK_SECRET_KEY) {
    return {
      error: jsonError(
        'CLERK_SECRET_KEY is not configured on Cloudflare Pages.',
        503,
        'CLERK_NOT_CONFIGURED'
      ),
      profile: null,
    };
  }

  const token = extractBearerToken(request);
  if (!token) {
    return {
      error: jsonError('Sign in with your Clerk account to continue.', 401, 'UNAUTHORIZED'),
      profile: null,
    };
  }

  const claims = await verifyClerkSessionToken(token, env);
  if (!claims) {
    return {
      error: jsonError('Invalid or expired Clerk session.', 401, 'UNAUTHORIZED'),
      profile: null,
    };
  }

  const profile = await fetchClerkUserProfile(claims.sub, env.CLERK_SECRET_KEY);
  if (!profile) {
    return {
      error: jsonError(
        'Unable to verify Clerk user email profile.',
        401,
        'UNAUTHORIZED'
      ),
      profile: null,
    };
  }

  return { error: null, profile };
}

async function ensureCustomerLinked(
  db: NonNullable<ReturnType<typeof requireDb>>,
  profile: {
    clerkUserId: string;
    email: string;
    name: string;
    phone: string | null;
  },
  preferredBranchId?: 'calaca' | 'lemery' | null
): Promise<DbCustomerRow> {
  // 1. Check by clerk_user_id first
  let existing = await db
    .prepare(
      `SELECT
        c.*,
        COUNT(o.id) AS orders_count,
        COALESCE(SUM(o.amount_paid_centavos), 0) AS total_spent_centavos
       FROM customers c
       LEFT JOIN orders o ON o.customer_id = c.id AND o.order_status != 'cancelled'
       WHERE c.clerk_user_id = ?
       GROUP BY c.id`
    )
    .bind(profile.clerkUserId)
    .first<DbCustomerRow>();

  if (existing) {
    return existing;
  }

  // 2. Link existing studio customer by email if they previously ordered as guest
  const byEmail = await db
    .prepare('SELECT id, phone, preferred_branch_id FROM customers WHERE lower(email) = ?')
    .bind(profile.email)
    .first<{ id: string; phone: string | null; preferred_branch_id: string | null }>();

  if (byEmail) {
    await db
      .prepare(
        `UPDATE customers SET
          clerk_user_id = ?,
          phone = COALESCE(phone, ?),
          preferred_branch_id = COALESCE(preferred_branch_id, ?),
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
      .bind(
        profile.clerkUserId,
        profile.phone,
        preferredBranchId ?? null,
        byEmail.id
      )
      .run();

    existing = await db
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
      .bind(byEmail.id)
      .first<DbCustomerRow>();

    if (existing) return existing;
  }

  // 3. Create new customer record linked to Clerk account
  const customerId = newId();
  await db
    .prepare(
      `INSERT INTO customers (
        id, clerk_user_id, name, email, phone, preferred_branch_id
      ) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      customerId,
      profile.clerkUserId,
      profile.name,
      profile.email,
      profile.phone,
      preferredBranchId ?? 'calaca'
    )
    .run();

  await writeAuditLog(db, {
    branchId: preferredBranchId ?? 'calaca',
    action: 'customer_account_created',
    entityType: 'customer',
    entityId: customerId,
    summary: `Customer account created via Clerk for ${profile.email}.`,
  });

  const created = await db
    .prepare(
      'SELECT *, 0 AS orders_count, 0 AS total_spent_centavos FROM customers WHERE id = ?'
    )
    .bind(customerId)
    .first<DbCustomerRow>();

  return created!;
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const auth = await authenticateClerkCustomer(context.request, context.env);
  if (auth.error || !auth.profile) return auth.error!;

  try {
    const customerRow = await ensureCustomerLinked(db, auth.profile);
    const ordersRes = await db
      .prepare(
        `SELECT * FROM orders
         WHERE customer_id = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .bind(customerRow.id)
      .all<DbOrderRow>();

    return jsonOk({
      customer: mapCustomerRow(customerRow),
      orders: (ordersRes.results ?? []).map(mapOrderRow),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('clerk_user_id')) {
      return jsonError(
        'Apply D1 migration 0003_clerk_customer_link.sql to enable Clerk account syncing.',
        503,
        'MIGRATION_REQUIRED'
      );
    }
    throw err;
  }
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const auth = await authenticateClerkCustomer(context.request, context.env);
  if (auth.error || !auth.profile) return auth.error!;

  const body = await parseJsonBody<{ preferredBranchId?: unknown }>(
    context.request
  );
  const preferredBranchId = isValidBranchId(body?.preferredBranchId)
    ? body.preferredBranchId
    : null;

  try {
    const customerRow = await ensureCustomerLinked(
      db,
      auth.profile,
      preferredBranchId
    );
    const ordersRes = await db
      .prepare(
        `SELECT * FROM orders
         WHERE customer_id = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .bind(customerRow.id)
      .all<DbOrderRow>();

    return jsonOk({
      customer: mapCustomerRow(customerRow),
      orders: (ordersRes.results ?? []).map(mapOrderRow),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (message.includes('clerk_user_id')) {
      return jsonError(
        'Apply D1 migration 0003_clerk_customer_link.sql to enable Clerk account syncing.',
        503,
        'MIGRATION_REQUIRED'
      );
    }
    throw err;
  }
};

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const auth = await authenticateClerkCustomer(context.request, context.env);
  if (auth.error || !auth.profile) return auth.error!;

  const body = await parseJsonBody<{
    name?: unknown;
    phone?: unknown;
    preferredBranchId?: unknown;
    address?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const existing = await ensureCustomerLinked(db, auth.profile);
  const name =
    body.name !== undefined ? cleanString(body.name, 160) : existing.name;
  if (!name) {
    return jsonError('Name cannot be empty.', 400);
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

  await db
    .prepare(
      `UPDATE customers SET
        name = ?,
        phone = ?,
        preferred_branch_id = ?,
        address = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND clerk_user_id = ?`
    )
    .bind(
      name,
      phone,
      preferredBranchId,
      address,
      existing.id,
      auth.profile.clerkUserId
    )
    .run();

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
    .bind(existing.id)
    .first<DbCustomerRow>();

  return jsonOk({
    customer: updated ? mapCustomerRow(updated) : null,
  });
};
