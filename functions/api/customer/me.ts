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
  mapInquiryRow,
  mapOrderRow,
  type DbCustomerRow,
  type DbInquiryRow,
  type DbOrderRow,
} from '../../lib/mappers';
import { sendWelcomeEmail } from '../../lib/resend';

export interface SavedBagEntry {
  productId: string;
  quantity: number;
  branchId: 'calaca' | 'lemery';
  size: 'Petite' | 'Signature' | 'Grand';
}

interface DbCustomerWithBagRow extends DbCustomerRow {
  saved_bag_json?: string | null;
}

function sanitizeBouquetSize(raw: unknown): 'Petite' | 'Signature' | 'Grand' {
  if (raw === 'Petite' || raw === 'Signature' || raw === 'Grand') {
    return raw;
  }
  return 'Signature';
}

function sanitizeSavedBag(raw: unknown): SavedBagEntry[] {
  if (!Array.isArray(raw)) return [];
  const entries: SavedBagEntry[] = [];
  const seen = new Set<string>();

  for (const item of raw.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const productId = cleanString(rec.productId, 120);
    const quantity =
      typeof rec.quantity === 'number' && Number.isFinite(rec.quantity)
        ? Math.min(99, Math.max(1, Math.trunc(rec.quantity)))
        : 0;
    const branchId = isValidBranchId(rec.branchId) ? rec.branchId : 'calaca';
    const size = sanitizeBouquetSize(rec.size);
    const dedupeKey = `${productId}::${size}`;
    if (!productId || quantity <= 0 || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    entries.push({ productId, quantity, branchId, size });
  }

  return entries;
}

function parseSavedBagJson(raw: string | null | undefined): SavedBagEntry[] {
  if (!raw) return [];
  try {
    return sanitizeSavedBag(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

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
): Promise<{ customer: DbCustomerWithBagRow; isNewlyRegistered: boolean }> {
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
    .first<DbCustomerWithBagRow>();

  if (existing) {
    return { customer: existing, isNewlyRegistered: false };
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
      .first<DbCustomerWithBagRow>();

    if (existing) {
      return { customer: existing, isNewlyRegistered: true };
    }
  }

  // 3. Create new customer record linked to Clerk account
  const customerId = newId();
  await db
    .prepare(
      `INSERT INTO customers (
        id, clerk_user_id, name, email, phone, preferred_branch_id, saved_bag_json
      ) VALUES (?, ?, ?, ?, ?, ?, '[]')`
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
    .first<DbCustomerWithBagRow>();

  return { customer: created!, isNewlyRegistered: true };
}

function dispatchWelcomeEmailOnce(
  context: Parameters<PagesFunction>[0],
  db: NonNullable<ReturnType<typeof requireDb>>,
  customer: DbCustomerWithBagRow,
  isNewlyRegistered: boolean
): void {
  if (!isNewlyRegistered || !customer.email || !context.env.RESEND_API_KEY) {
    return;
  }

  const task = (async () => {
    const alreadySent = await db
      .prepare(
        `SELECT id FROM audit_logs
         WHERE action = 'welcome_email_sent' AND entity_id = ?
         LIMIT 1`
      )
      .bind(customer.id)
      .first<{ id: string }>();

    if (alreadySent) return;

    const result = await sendWelcomeEmail(context.env, {
      to: customer.email,
      fullName: customer.name,
    });

    if (result.ok) {
      await writeAuditLog(db, {
        branchId: customer.preferred_branch_id ?? 'calaca',
        action: 'welcome_email_sent',
        entityType: 'customer',
        entityId: customer.id,
        summary: `Sent welcome email via Resend to ${customer.email}.`,
      });
    } else if (!result.skipped) {
      await writeAuditLog(db, {
        branchId: customer.preferred_branch_id ?? 'calaca',
        action: 'welcome_email_failed',
        entityType: 'customer',
        entityId: customer.id,
        summary: `Failed to send welcome email to ${customer.email}: ${result.error ?? 'Unknown error'}`,
      });
    }
  })();

  if (typeof context.waitUntil === 'function') {
    context.waitUntil(task);
  }
}

async function loadCustomerActivity(
  db: NonNullable<ReturnType<typeof requireDb>>,
  customerRow: DbCustomerWithBagRow,
  email: string
) {
  const [ordersRes, inquiriesRes] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM orders
         WHERE customer_id = ?
         ORDER BY created_at DESC
         LIMIT 50`
      )
      .bind(customerRow.id)
      .all<DbOrderRow>(),
    db
      .prepare(
        `SELECT * FROM inquiries
         WHERE lower(email) = ?
         ORDER BY created_at DESC
         LIMIT 25`
      )
      .bind(email.toLowerCase())
      .all<DbInquiryRow>(),
  ]);

  return {
    customer: mapCustomerRow(customerRow),
    orders: (ordersRes.results ?? []).map(mapOrderRow),
    inquiries: (inquiriesRes.results ?? []).map(mapInquiryRow),
    savedBag: parseSavedBagJson(customerRow.saved_bag_json),
  };
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const auth = await authenticateClerkCustomer(context.request, context.env);
  if (auth.error || !auth.profile) return auth.error!;

  try {
    const { customer: customerRow, isNewlyRegistered } =
      await ensureCustomerLinked(db, auth.profile);
    dispatchWelcomeEmailOnce(context, db, customerRow, isNewlyRegistered);
    const payload = await loadCustomerActivity(db, customerRow, auth.profile.email);
    return jsonOk(payload);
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
    const { customer: customerRow, isNewlyRegistered } =
      await ensureCustomerLinked(db, auth.profile, preferredBranchId);
    dispatchWelcomeEmailOnce(context, db, customerRow, isNewlyRegistered);
    const payload = await loadCustomerActivity(db, customerRow, auth.profile.email);
    return jsonOk(payload);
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
    savedBag?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const { customer: existing, isNewlyRegistered } = await ensureCustomerLinked(
    db,
    auth.profile
  );
  dispatchWelcomeEmailOnce(context, db, existing, isNewlyRegistered);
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
  const savedBagJson =
    body.savedBag !== undefined
      ? JSON.stringify(sanitizeSavedBag(body.savedBag))
      : (existing.saved_bag_json ?? '[]');

  await db
    .prepare(
      `UPDATE customers SET
        name = ?,
        phone = ?,
        preferred_branch_id = ?,
        address = ?,
        saved_bag_json = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ? AND clerk_user_id = ?`
    )
    .bind(
      name,
      phone,
      preferredBranchId,
      address,
      savedBagJson,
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
    .first<DbCustomerWithBagRow>();

  return jsonOk({
    customer: updated ? mapCustomerRow(updated) : null,
    savedBag: parseSavedBagJson(updated?.saved_bag_json),
  });
};
