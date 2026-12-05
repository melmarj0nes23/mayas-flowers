import type { AdminSettingsResponse } from '../../../../src/types/admin';
import type { OccasionSlug } from '../../../../src/types/storefront';
import { DEFAULT_LANDING_CONTENT } from '../../../../src/data/sampleStorefrontData';
import { writeAuditLog } from '../../../lib/audit';
import { requireAdminRole } from '../../../lib/auth';
import { ensureD1Schema } from '../../../lib/bootstrapSchema';
import {
  cleanString,
  isValidBranchId,
  isValidEmail,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  sanitizePublicImageUrl,
  type PagesFunction,
} from '../../../lib/cloudflare';
import {
  buildLandingContentFromMap,
  LANDING_SETTING_KEYS,
  OCCASION_SETTING_KEY_MAP,
} from '../../../lib/landingContent';
import { mapBranchRow, type DbBranchRow } from '../../../lib/mappers';
import { sanitizeCentavos } from '../../../lib/money';

async function upsertSetting(
  db: NonNullable<Parameters<typeof requireDb>[0]['DB']>,
  key: string,
  value: string
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
    )
    .bind(key, value)
    .run();
}

async function loadSettingsResponse(
  context: Parameters<PagesFunction>[0]
): Promise<AdminSettingsResponse> {
  const db = context.env.DB!;
  const settingKeys = ['shop_name', 'shop_tagline', ...LANDING_SETTING_KEYS];
  const placeholders = settingKeys.map(() => '?').join(', ');

  const [settingsRes, branchesRes] = await Promise.all([
    db
      .prepare(`SELECT key, value FROM app_settings WHERE key IN (${placeholders})`)
      .bind(...settingKeys)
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
    landingContent: buildLandingContentFromMap(settingsMap),
    branches: (branchesRes.results ?? []).map(mapBranchRow),
    integrations: {
      d1Configured: true,
      clerkConfigured: Boolean(context.env.CLERK_SECRET_KEY),
      resendConfigured: Boolean(context.env.RESEND_API_KEY),
      r2Configured: Boolean(context.env.R2_BUCKET),
    },
  };
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  await ensureD1Schema(db);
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
  await ensureD1Schema(db);
  const { error } = await requireAdminRole(context, db, ['super_admin', 'admin']);
  if (error) return error;

  const body = await parseJsonBody<{
    shopName?: unknown;
    tagline?: unknown;
    hero?: {
      eyebrow?: unknown;
      headline?: unknown;
      subheadline?: unknown;
      ctaLabel?: unknown;
      imageSrc?: unknown;
      imageAlt?: unknown;
    };
    ourCraft?: {
      eyebrow?: unknown;
      headline?: unknown;
      description?: unknown;
      ctaLabel?: unknown;
      imageSrc?: unknown;
      imageAlt?: unknown;
    };
    occasionCovers?: Partial<
      Record<
        OccasionSlug,
        {
          imageSrc?: unknown;
          imageAlt?: unknown;
        }
      >
    >;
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
    await upsertSetting(db, 'shop_name', shopName);
  }

  if (body.tagline !== undefined) {
    const tagline = cleanString(body.tagline, 200);
    if (!tagline) {
      return jsonError('Tagline cannot be empty.', 400);
    }
    await upsertSetting(db, 'shop_tagline', tagline);
  }

  if (body.hero && typeof body.hero === 'object') {
    const h = body.hero;
    const eyebrow = cleanString(h.eyebrow, 80);
    const headline = cleanString(h.headline, 140);
    const subheadline = cleanString(h.subheadline, 320);
    const ctaLabel = cleanString(h.ctaLabel, 60);
    const imageSrc = sanitizePublicImageUrl(h.imageSrc);
    const imageAlt = cleanString(h.imageAlt, 240);

    if (!eyebrow || !headline || !subheadline || !ctaLabel) {
      return jsonError(
        'Hero eyebrow, headline, subheadline, and button label are required.',
        400
      );
    }
    if (!imageSrc) {
      return jsonError(
        'Please provide a valid HTTPS or local asset image URL for the Hero section.',
        400
      );
    }

    await db.batch([
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_eyebrow', eyebrow),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_headline', headline),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_subheadline', subheadline),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_cta_label', ctaLabel),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_image_url', imageSrc),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('hero_image_alt', imageAlt || headline),
    ]);

    await writeAuditLog(db, {
      action: 'landing_hero_updated',
      entityType: 'app_settings',
      entityId: 'hero',
      summary: `Updated landing page Hero section ("${headline}").`,
    });
  }

  if (body.ourCraft && typeof body.ourCraft === 'object') {
    const c = body.ourCraft;
    const eyebrow = cleanString(c.eyebrow, 80);
    const headline = cleanString(c.headline, 140);
    const description = cleanString(c.description, 500);
    const ctaLabel = cleanString(c.ctaLabel, 60);
    const imageSrc = sanitizePublicImageUrl(c.imageSrc);
    const imageAlt = cleanString(c.imageAlt, 240);

    if (!eyebrow || !headline || !description || !ctaLabel) {
      return jsonError(
        'Our Craft eyebrow, headline, description, and button label are required.',
        400
      );
    }
    if (!imageSrc) {
      return jsonError(
        'Please provide a valid HTTPS or local asset image URL for the Our Craft section.',
        400
      );
    }

    await db.batch([
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_eyebrow', eyebrow),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_headline', headline),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_description', description),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_cta_label', ctaLabel),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_image_url', imageSrc),
      db
        .prepare(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
        )
        .bind('our_craft_image_alt', imageAlt || headline),
    ]);

    await writeAuditLog(db, {
      action: 'landing_our_craft_updated',
      entityType: 'app_settings',
      entityId: 'our_craft',
      summary: `Updated landing page Our Craft section ("${headline}").`,
    });
  }

  if (body.occasionCovers && typeof body.occasionCovers === 'object') {
    const slugs: OccasionSlug[] = [
      'birthday',
      'anniversary',
      'wedding',
      'just-because',
      'sympathy',
    ];
    const statements: ReturnType<typeof db.prepare>[] = [];
    const updatedLabels: string[] = [];

    for (const slug of slugs) {
      const entry = body.occasionCovers[slug];
      if (!entry || typeof entry !== 'object') continue;
      const imageSrc = sanitizePublicImageUrl(entry.imageSrc);
      if (!imageSrc) {
        return jsonError(
          `Please provide a valid HTTPS or local asset image URL for the "${slug}" occasion cover.`,
          400
        );
      }
      const fallbackAlt = DEFAULT_LANDING_CONTENT.occasionCovers[slug].imageAlt;
      const imageAlt = cleanString(entry.imageAlt, 240) || fallbackAlt;
      const keys = OCCASION_SETTING_KEY_MAP[slug];

      statements.push(
        db
          .prepare(
            `INSERT INTO app_settings (key, value, updated_at)
             VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
          )
          .bind(keys.urlKey, imageSrc),
        db
          .prepare(
            `INSERT INTO app_settings (key, value, updated_at)
             VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
          )
          .bind(keys.altKey, imageAlt)
      );
      updatedLabels.push(slug);
    }

    if (statements.length > 0) {
      await db.batch(statements);
      await writeAuditLog(db, {
        action: 'landing_occasion_covers_updated',
        entityType: 'app_settings',
        entityId: 'occasion_covers',
        summary: `Updated Shop by Occasion cover photos (${updatedLabels.join(', ')}).`,
      });
    }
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
