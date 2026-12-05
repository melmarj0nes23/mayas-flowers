import { jsonError, jsonOk, requireDb, type PagesFunction } from '../lib/cloudflare';
import { loadPublicCatalog } from '../lib/catalog';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  const catalog = await loadPublicCatalog(db);
  return jsonOk(catalog);
};
