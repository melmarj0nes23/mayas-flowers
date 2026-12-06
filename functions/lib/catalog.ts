import type {
  BranchId,
  BranchInfo,
  LandingContentSettings,
  OccasionCategory,
  OccasionSlug,
  Product,
} from '../../src/types/storefront';
import { ensureD1Schema } from './bootstrapSchema';
import type { D1Database } from './cloudflare';
import {
  buildLandingContentFromMap,
  buildOccasionsFromMap,
  LANDING_SETTING_KEYS,
} from './landingContent';
import { mapProductRow, type DbProductRow } from './mappers';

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

export interface PublicCatalogPayload {
  branches: BranchInfo[];
  occasions: OccasionCategory[];
  products: Product[];
  landingContent: LandingContentSettings;
}

export async function loadPublicCatalog(
  db: D1Database
): Promise<PublicCatalogPayload> {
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
      // Pricing is quote-only on the public storefront to keep studio rates private
      pricePhp: 0,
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

  return { branches, occasions, products, landingContent };
}

function serializeBootstrapJson(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function injectInitialCatalogIntoHtml(
  html: string,
  catalog: PublicCatalogPayload
): string {
  const scriptTag = `<script id="maya-initial-catalog">window.__MAYA_INITIAL_CATALOG__=${serializeBootstrapJson(
    catalog
  )};</script>`;
  const headCloseIdx = html.lastIndexOf('</head>');
  if (headCloseIdx !== -1) {
    return `${html.slice(0, headCloseIdx)}${scriptTag}\n${html.slice(headCloseIdx)}`;
  }
  return html;
}
