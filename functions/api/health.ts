import { jsonOk, requireDb, type PagesFunction } from '../lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonOk({
      ok: true,
      d1Bound: false,
      schemaReady: false,
    });
  }

  try {
    const row = await db
      .prepare('SELECT COUNT(*) AS count FROM branches')
      .first<{ count: number }>();
    return jsonOk({
      ok: true,
      d1Bound: true,
      schemaReady: typeof row?.count === 'number',
      branchCount: row?.count ?? 0,
    });
  } catch {
    return jsonOk({
      ok: true,
      d1Bound: true,
      schemaReady: false,
    });
  }
};
