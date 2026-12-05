import { writeAuditLog } from '../../../lib/audit';
import { requireAdminAuth } from '../../../lib/auth';
import {
  cleanNullableString,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapInquiryRow, type DbInquiryRow } from '../../../lib/mappers';

const VALID_INQUIRY_STATUSES = new Set([
  'new',
  'in_progress',
  'quoted',
  'closed',
]);

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const authError = await requireAdminAuth(context, db);
  if (authError) return authError;

  const inquiryId = context.params.id;
  if (!inquiryId) {
    return jsonError('Inquiry ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM inquiries WHERE id = ?')
    .bind(inquiryId)
    .first<DbInquiryRow>();
  if (!existing) {
    return jsonError('Inquiry not found.', 404, 'NOT_FOUND');
  }

  const body = await parseJsonBody<{
    status?: unknown;
    staffNotes?: unknown;
  }>(context.request);
  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const nextStatus =
    typeof body.status === 'string' && VALID_INQUIRY_STATUSES.has(body.status)
      ? body.status
      : existing.status;

  const nextStaffNotes =
    body.staffNotes !== undefined
      ? cleanNullableString(body.staffNotes, 800)
      : existing.staff_notes;

  await db
    .prepare(
      `UPDATE inquiries SET
        status = ?,
        staff_notes = ?,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(nextStatus, nextStaffNotes, inquiryId)
    .run();

  await writeAuditLog(db, {
    branchId: existing.branch_id,
    action: 'inquiry_updated',
    entityType: 'inquiry',
    entityId: inquiryId,
    summary: `Inquiry from ${existing.customer_name} marked ${nextStatus}.`,
  });

  const updated = await db
    .prepare('SELECT * FROM inquiries WHERE id = ?')
    .bind(inquiryId)
    .first<DbInquiryRow>();

  return jsonOk({ inquiry: updated ? mapInquiryRow(updated) : null });
};
