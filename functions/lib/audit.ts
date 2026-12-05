import { newId, type D1Database } from './cloudflare';

export async function writeAuditLog(
  db: D1Database,
  params: {
    branchId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    summary: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO audit_logs (id, branch_id, action, entity_type, entity_id, summary)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      newId(),
      params.branchId ?? null,
      params.action,
      params.entityType,
      params.entityId,
      params.summary.slice(0, 400)
    )
    .run();
}
