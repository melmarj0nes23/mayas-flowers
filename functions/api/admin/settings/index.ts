import type { AdminSettingsResponse } from '../../../../src/types/admin';
import { writeAuditLog } from '../../../lib/audit';
import { requireAdminRole } from '../../../lib/auth';
import {
  cleanString,
  isValidBranchId,
  isValidEmail,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapBranchRow, type DbBranchRow } from '../../../lib/mappers';
import { sanitizeCentavos } from '../../../lib/money';

async function loadSettingsResponse(
  context: Parameters<PagesFunction>[0]
): Promise<AdminSettingsResponse> {
  const db = context.env.DB!;
  const [settingsRes, branchesRes] = await Promise.all([
    db
      .prepare('SELECT key, value FROM app_settings WHERE key IN (?, ?)')
      .bind('shop_name', 'shop_tagline')
      .all<{ key: string; value: string }>(),
    db.prepare('SELECT * FROM branches ORDER BY name ASC').all<DbBranchRow>(),
  ]);

  const settingsMap = new Map<string, string>();
  for (const row of settingsRes.results ?? []) {
    settingsMap.set(row.key, row.value);
  }

  return {
    shopName: settingsMap.get('shop_name') ?? "Maya's Flower Shop",
    tagline: settingsMap.get('shop_tagline') ?? 'Make Every Moment Bloom.',
    branches: (branchesRes.results ?? []).map(mapBranchRow),
    integrations: {
      d1Configured: true,
      adminPasscodeEnvConfigured: Boolean(
        context.env.ADMIN_PASSCODE &&
          context.env.ADMIN_PASSCODE.trim().length >= 8
      ),
      clerkConfigured: Boolean(context.env.CLERK_SECRET_KEY),
      resendConfigured: Boolean(context.env.RESEND_API_KEY),
      r2Configured: Boolean(context.env.PRIVATE_DOCS_R2),
    },
  };
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { error } = await requireAdminRole(context, db, ['super_admin', 'admin']);
  if (error) return error;

  const settings = await loadSettingsResponse(context);
  return jsonOk(settings);
};

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { error } = await requireAdminRole(context, db, ['super_admin', 'admin']);
  if (error) return error;

  const body = await parseJsonBody<{
    shopName?: unknown;
    tagline?: unknown;
    branch?: {
      id?: unknown;
      name?: unknown;
      address?: unknown;
      hours?: unknown;
      phone?: unknown;
      email?: unknown;
      facebookUrl?: unknown;
      pickupNote?: unknown;
      defaultDeliveryFeeCentavos?: unknown;
      isActive?: unknown;
    };
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  if (body.shopName !== undefined) {
    const shopName = cleanString(body.shopName, 140);
    if (!shopName) {
      return jsonError('Shop name cannot be empty.', 400);
    }
    await db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('shop_name', ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
      )
      .bind(shopName)
      .run();
  }

  if (body.tagline !== undefined) {
    const tagline = cleanString(body.tagline, 200);
    if (!tagline) {
      return jsonError('Tagline cannot be empty.', 400);
    }
    await db
      .prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('shop_tagline', ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         ON CONFLICT(key) DO UPDATE SET
           value = excluded.value,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
      )
      .bind(tagline)
      .run();
  }

  if (body.branch) {
    const b = body.branch;
    if (!isValidBranchId(b.id)) {
      return jsonError('Valid branch.id (calaca or lemery) is required.', 400);
    }
    const existing = await db
      .prepare('SELECT * FROM branches WHERE id = ?')
      .bind(b.id)
      .first<DbBranchRow>();
    if (!existing) {
      return jsonError('Branch not found.', 404, 'NOT_FOUND');
    }

    const name = b.name !== undefined ? cleanString(b.name, 140) : existing.name;
    const address =
      b.address !== undefined ? cleanString(b.address, 300) : existing.address;
    const hours =
      b.hours !== undefined ? cleanString(b.hours, 160) : existing.hours;
    const phone =
      b.phone !== undefined ? cleanString(b.phone, 40) : existing.phone;
    const email =
      b.email !== undefined
        ? cleanString(b.email, 200).toLowerCase()
        : existing.email;
    const facebookUrl =
      b.facebookUrl !== undefined
        ? cleanString(b.facebookUrl, 300)
        : existing.facebook_url;
    const pickupNote =
      b.pickupNote !== undefined
        ? cleanString(b.pickupNote, 400)
        : existing.pickup_note;
    const fee =
      b.defaultDeliveryFeeCentavos !== undefined
        ? sanitizeCentavos(b.defaultDeliveryFeeCentavos)
        : existing.default_delivery_fee_centavos;
    const isActive =
      typeof b.isActive === 'boolean' ? (b.isActive ? 1 : 0) : existing.is_active;

    if (!name || !address || !hours || !phone || !isValidEmail(email) || fee === null) {
      return jsonError('Invalid branch settings values.', 400);
    }

    await db
      .prepare(
        `UPDATE branches SET
          name = ?, address = ?, hours = ?, phone = ?, email = ?,
          facebook_url = ?, pickup_note = ?, default_delivery_fee_centavos = ?,
          is_active = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
      .bind(
        name,
        address,
        hours,
        phone,
        email,
        facebookUrl,
        pickupNote,
        fee,
        isActive,
        b.id
      )
      .run();

    await writeAuditLog(db, {
      branchId: b.id,
      action: 'branch_settings_updated',
      entityType: 'branch',
      entityId: b.id,
      summary: `Updated branch settings for ${name}.`,
    });
  }

  const settings = await loadSettingsResponse(context);
  return jsonOk(settings);
};
