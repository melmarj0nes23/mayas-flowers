import { normalizeOccasionList } from '../../../../src/utils/momentCategories';
import {
  buildProductImageAlt,
  cleanProductName,
  normalizeProductNameKey,
} from '../../../../src/utils/productText';
import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanString,
  isValidBranchId,
  jsonError,
  jsonOk,
  newId,
  parseJsonBody,
  requireDb,
  sanitizePublicImageUrl,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapProductRow, type DbProductRow } from '../../../lib/mappers';
import { sanitizeCentavos } from '../../../lib/money';

const MAX_BEST_SELLERS = 16;

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const result = await db
    .prepare('SELECT * FROM products ORDER BY is_active DESC, is_best_seller DESC, name ASC')
    .all<DbProductRow>();

  return jsonOk({
    products: (result.results ?? []).map(mapProductRow),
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
    slug?: unknown;
    shortDescription?: unknown;
    fullDescription?: unknown;
    priceCentavos?: unknown;
    imageUrl?: unknown;
    imageAlt?: unknown;
    occasions?: unknown;
    availableBranches?: unknown;
    stemsNote?: unknown;
    wrappingNote?: unknown;
    dimensionsNote?: unknown;
    isBestSeller?: unknown;
    isActive?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const name = cleanProductName(cleanString(body.name, 140));
  const shortDescription = cleanString(body.shortDescription, 280);
  const fullDescription =
    cleanString(body.fullDescription, 1200) || shortDescription;
  const priceCentavos =
    body.priceCentavos === undefined || body.priceCentavos === null
      ? 0
      : sanitizeCentavos(body.priceCentavos);

  if (!name || !shortDescription || priceCentavos === null) {
    return jsonError(
      'Product name, short description, and valid non-negative price are required.',
      400
    );
  }

  const candidateNameKey = normalizeProductNameKey(name);
  const existingNamesRes = await db
    .prepare('SELECT id, name FROM products')
    .all<{ id: string; name: string }>();
  const nameConflict = (existingNamesRes.results ?? []).find(
    (row) => normalizeProductNameKey(row.name) === candidateNameKey
  );
  if (nameConflict) {
    return jsonError(
      `An arrangement named "${nameConflict.name}" already exists. Please use a unique arrangement name.`,
      409,
      'NAME_CONFLICT'
    );
  }

  const slugBase = toSlug(cleanString(body.slug, 80) || name) || 'arrangement';
  const existingSlug = await db
    .prepare('SELECT id FROM products WHERE slug = ? OR id = ?')
    .bind(slugBase, slugBase)
    .first<{ id: string }>();
  const slug = existingSlug ? `${slugBase}-${newId().slice(0, 4)}` : slugBase;
  const id = slug;

  const rawImageInput = cleanString(body.imageUrl, 600);
  const imageUrl = rawImageInput
    ? sanitizePublicImageUrl(rawImageInput)
    : '/src/assets/images/product_maya_classic_1796464755430.jpg';
  if (!imageUrl) {
    return jsonError(
      'Please provide a valid HTTPS or local asset image URL.',
      400
    );
  }
  const imageAlt = buildProductImageAlt(
    name,
    shortDescription,
    cleanString(body.imageAlt, 200)
  );

  const occasions = Array.isArray(body.occasions)
    ? normalizeOccasionList(body.occasions)
    : ['celebrations'];

  const branches = Array.isArray(body.availableBranches)
    ? body.availableBranches.filter(isValidBranchId)
    : ['calaca', 'lemery'];

  const stemsNote = cleanString(body.stemsNote, 300);
  const wrappingNote = cleanString(body.wrappingNote, 300);
  const dimensionsNote = cleanString(body.dimensionsNote, 200);
  const isBestSeller = body.isBestSeller === true ? 1 : 0;
  const isActive = body.isActive === false ? 0 : 1;

  if (isBestSeller === 1) {
    const countRow = await db
      .prepare('SELECT COUNT(*) AS count FROM products WHERE is_best_seller = 1')
      .first<{ count: number }>();
    if ((countRow?.count ?? 0) >= MAX_BEST_SELLERS) {
      return jsonError(
        `You can feature up to ${MAX_BEST_SELLERS} Best Seller arrangements on the landing page. Uncheck another Best Seller first.`,
        400,
        'BEST_SELLER_LIMIT_REACHED'
      );
    }
  }

  await db
    .prepare(
      `INSERT INTO products (
        id, slug, name, short_description, full_description,
        price_centavos, image_url, image_alt,
        occasions_json, available_branches_json,
        stems_note, wrapping_note, dimensions_note,
        is_best_seller, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      slug,
      name,
      shortDescription,
      fullDescription,
      priceCentavos,
      imageUrl,
      imageAlt,
      JSON.stringify(occasions),
      JSON.stringify(branches.length > 0 ? branches : ['calaca', 'lemery']),
      stemsNote,
      wrappingNote,
      dimensionsNote,
      isBestSeller,
      isActive
    )
    .run();

  await writeAuditLog(db, {
    action: 'product_created',
    entityType: 'product',
    entityId: id,
    summary: `Added arrangement "${name}".`,
  });

  const created = await db
    .prepare('SELECT * FROM products WHERE id = ?')
    .bind(id)
    .first<DbProductRow>();

  return jsonOk({ product: created ? mapProductRow(created) : null }, 201);
};
