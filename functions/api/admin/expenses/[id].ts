import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapExpenseRow, type DbExpenseRow } from '../../../lib/mappers';

const VALID_EXPENSE_STATUSES = new Set(['recorded', 'approved', 'voided']);

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const expenseId = context.params.id;
  if (!expenseId) {
    return jsonError('Expense ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM expenses WHERE id = ?')
    .bind(expenseId)
    .first<DbExpenseRow>();
  if (!existing) {
    return jsonError('Expense not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{ status?: unknown }>(context.request);
  if (
    !body ||
    typeof body.status !== 'string' ||
    !VALID_EXPENSE_STATUSES.has(body.status)
  ) {
    return jsonError('Valid expense status is required.', 400);
  }

  await db
    .prepare(
      `UPDATE expenses SET
        status = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(body.status, expenseId)
    .run();

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: 'expense_status_updated',
    entityType: 'expense',
    entityId: expenseId,
    summary: `Expense ${expenseId} status changed to ${body.status}.`,
  });

  const updated = await db
    .prepare('SELECT * FROM expenses WHERE id = ?')
    .bind(expenseId)
    .first<DbExpenseRow>();

  return jsonOk({ expense: updated ? mapExpenseRow(updated) : null });
};

export const onRequestDelete: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const expenseId = context.params.id;
  if (!expenseId) {
    return jsonError('Expense ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT id, branch_id, vendor_name FROM expenses WHERE id = ?')
    .bind(expenseId)
    .first<{ id: string; branch_id: string; vendor_name: string }>();
  if (!existing) {
    return jsonError('Expense not found.', 404, 'NOT_FOUND');
  }

  await db.prepare('DELETE FROM expenses WHERE id = ?').bind(expenseId).run();

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: 'expense_deleted',
    entityType: 'expense',
    entityId: expenseId,
    summary: `Deleted expense for ${existing.vendor_name}.`,
  });

  return jsonOk({ deletedId: expenseId });
};
