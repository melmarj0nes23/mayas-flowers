import type {
  BranchId,
  BranchInfo,
  OccasionSlug,
  Product,
} from '../../src/types/storefront';
import { ensureD1Schema } from '../lib/bootstrapSchema';
import { jsonError, jsonOk, requireDb, type PagesFunction } from '../lib/cloudflare';
import {
  buildLandingContentFromMap,
  buildOccasionsFromMap,
  LANDING_SETTING_KEYS,
} from '../lib/landingContent';
import { mapProductRow, type DbProductRow } from '../lib/mappers';

const VALID_OCCASIONS = new Set<string>([
  'birthday',
  'anniversary',
  'wedding',
  'just-because',
  'sympathy',
]);

function isOccasionSlug(value: string): value is OccasionSlug {
  return VALID_OCCASIONS.has(value);
}

interface DbPublicBranchRow {
  id: string;
  name: string;
  city_province: string;
  address: string;
  hours: string;
  phone: string;
  email: string;
  facebook_url: string;
  pickup_note: string;
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  await ensureD1Schema(db);

  const placeholders = LANDING_SETTING_KEYS.map(() => '?').join(', ');

  const [branchesRes, productsRes, settingsRes] = await Promise.all([
    db
      .prepare(
        `SELECT id, name, city_province, address, hours, phone, email, facebook_url, pickup_note
         FROM branches
         WHERE is_active = 1
         ORDER BY name ASC`
      )
      .all<DbPublicBranchRow>(),
    db
      .prepare(
        `SELECT *
         FROM products
         WHERE is_active = 1
         ORDER BY is_best_seller DESC, created_at ASC`
      )
      .all<DbProductRow>(),
    db
      .prepare(`SELECT key, value FROM app_settings WHERE key IN (${placeholders})`)
      .bind(...LANDING_SETTING_KEYS)
      .all<{ key: string; value: string }>(),
  ]);

  const branches: BranchInfo[] = (branchesRes.results ?? []).map((row) => ({
    id: row.id as BranchId,
    name: row.name,
    cityProvince: row.city_province,
    address: row.address,
    hours: row.hours,
    phone: row.phone,
    email: row.email,
    facebookUrl: row.facebook_url,
    pickupNote: row.pickup_note,
  }));

  const products: Product[] = (productsRes.results ?? []).map((row) => {
    const mapped = mapProductRow(row);
    return {
      id: mapped.id,
      slug: mapped.slug,
      name: mapped.name,
      shortDescription: mapped.shortDescription,
      fullDescription: mapped.fullDescription,
      pricePhp: Math.round(mapped.priceCentavos / 100),
      imageSrc: mapped.imageUrl,
      imageAlt: mapped.imageAlt,
      occasions: mapped.occasions.filter(isOccasionSlug),
      stemsNote: mapped.stemsNote,
      wrappingNote: mapped.wrappingNote,
      dimensionsNote: mapped.dimensionsNote,
      availableBranches: mapped.availableBranches,
      isBestSeller: mapped.isBestSeller,
    };
  });

  const settingsMap = new Map<string, string>();
  for (const row of settingsRes.results ?? []) {
    settingsMap.set(row.key, row.value);
  }
  const landingContent = buildLandingContentFromMap(settingsMap);
  const occasions = buildOccasionsFromMap(settingsMap);

  return jsonOk({ branches, occasions, products, landingContent });
};
