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

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const productId = context.params.id;
  if (!productId) {
    return jsonError('Product ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM products WHERE id = ?')
    .bind(productId)
    .first<DbProductRow>();
  if (!existing) {
    return jsonError('Product not found.', 404, 'NOT_FOUND');
  }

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

  const name =
    body.name !== undefined
      ? cleanProductName(cleanString(body.name, 140))
      : existing.name;
  const shortDescription =
    body.shortDescription !== undefined
      ? cleanString(body.shortDescription, 280)
      : existing.short_description;
  const fullDescription =
    body.fullDescription !== undefined
      ? cleanString(body.fullDescription, 1200)
      : existing.full_description;
  const priceCentavos =
    body.priceCentavos !== undefined
      ? sanitizeCentavos(body.priceCentavos ?? 0)
      : existing.price_centavos;

  if (!name || !shortDescription || priceCentavos === null) {
    return jsonError('Invalid product name, description, or price.', 400);
  }

  if (body.name !== undefined) {
    const candidateNameKey = normalizeProductNameKey(name);
    const otherProductsRes = await db
      .prepare('SELECT id, name FROM products WHERE id != ?')
      .bind(productId)
      .all<{ id: string; name: string }>();
    const nameConflict = (otherProductsRes.results ?? []).find(
      (row) => normalizeProductNameKey(row.name) === candidateNameKey
    );
    if (nameConflict) {
      return jsonError(
        `An arrangement named "${nameConflict.name}" already exists. Please use a unique arrangement name.`,
        409,
        'NAME_CONFLICT'
      );
    }
  }

  let slug = existing.slug;
  if (body.slug !== undefined) {
    const requestedSlug = toSlug(cleanString(body.slug, 80));
    if (!requestedSlug) {
      return jsonError('URL slug cannot be empty.', 400);
    }
    if (requestedSlug !== existing.slug) {
      const conflict = await db
        .prepare('SELECT id FROM products WHERE slug = ? AND id != ?')
        .bind(requestedSlug, productId)
        .first<{ id: string }>();
      if (conflict) {
        return jsonError(
          `The URL slug "${requestedSlug}" is already used by another arrangement.`,
          409,
          'SLUG_CONFLICT'
        );
      }
      slug = requestedSlug;
    }
  }

  let imageUrl = existing.image_url;
  if (body.imageUrl !== undefined) {
    const rawImage = cleanString(body.imageUrl, 600);
    if (rawImage) {
      const sanitized = sanitizePublicImageUrl(rawImage);
      if (!sanitized) {
        return jsonError(
          'Please provide a valid HTTPS or local asset image URL.',
          400
        );
      }
      imageUrl = sanitized;
    }
  }
  const imageAlt = buildProductImageAlt(
    name,
    shortDescription,
    body.imageAlt !== undefined
      ? cleanString(body.imageAlt, 200)
      : existing.image_alt
  );

  const occasionsJson = Array.isArray(body.occasions)
    ? JSON.stringify(normalizeOccasionList(body.occasions))
    : existing.occasions_json;

  const branchesJson = Array.isArray(body.availableBranches)
    ? JSON.stringify(body.availableBranches.filter(isValidBranchId))
    : existing.available_branches_json;

  const stemsNote =
    body.stemsNote !== undefined
      ? cleanString(body.stemsNote, 300)
      : existing.stems_note;
  const wrappingNote =
    body.wrappingNote !== undefined
      ? cleanString(body.wrappingNote, 300)
      : existing.wrapping_note;
  const dimensionsNote =
    body.dimensionsNote !== undefined
      ? cleanString(body.dimensionsNote, 200)
      : existing.dimensions_note;
  const isBestSeller =
    typeof body.isBestSeller === 'boolean'
      ? body.isBestSeller
        ? 1
        : 0
      : existing.is_best_seller;
  const isActive =
    typeof body.isActive === 'boolean'
      ? body.isActive
        ? 1
        : 0
      : existing.is_active;

  if (isBestSeller === 1 && existing.is_best_seller !== 1) {
    const countRow = await db
      .prepare(
        'SELECT COUNT(*) AS count FROM products WHERE is_best_seller = 1 AND id != ?'
      )
      .bind(productId)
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
      `UPDATE products SET
        slug = ?, name = ?, short_description = ?, full_description = ?,
        price_centavos = ?, image_url = ?, image_alt = ?,
        occasions_json = ?, available_branches_json = ?,
        stems_note = ?, wrapping_note = ?, dimensions_note = ?,
        is_best_seller = ?, is_active = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(
      slug,
      name,
      shortDescription,
      fullDescription,
      priceCentavos,
      imageUrl,
      imageAlt,
      occasionsJson,
      branchesJson,
      stemsNote,
      wrappingNote,
      dimensionsNote,
      isBestSeller,
      isActive,
      productId
    )
    .run();

  await writeAuditLog(db, {
    action: 'product_updated',
    entityType: 'product',
    entityId: productId,
    summary: `Updated arrangement "${name}" (active=${isActive === 1}).`,
  });

  const updated = await db
    .prepare('SELECT * FROM products WHERE id = ?')
    .bind(productId)
    .first<DbProductRow>();

  return jsonOk({ product: updated ? mapProductRow(updated) : null });
};

export const onRequestDelete: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const productId = context.params.id;
  if (!productId) {
    return jsonError('Product ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT id, name FROM products WHERE id = ?')
    .bind(productId)
    .first<{ id: string; name: string }>();
  if (!existing) {
    return jsonError('Product not found.', 404, 'NOT_FOUND');
  }

  await db.prepare('DELETE FROM products WHERE id = ?').bind(productId).run();

  await writeAuditLog(db, {
    action: 'product_deleted',
    entityType: 'product',
    entityId: productId,
    summary: `Deleted arrangement "${existing.name}".`,
  });

  return jsonOk({ deletedId: productId });
};
