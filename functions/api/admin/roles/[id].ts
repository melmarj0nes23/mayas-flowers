import type { StudioRole } from '../../../../src/types/admin';
import type { BranchId } from '../../../../src/types/storefront';
import { writeAuditLog } from '../../../lib/audit';
import { getEnvClerkAdminEmails, requireAdminRole } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapUserRoleRow, type DbUserRoleRow } from '../../../lib/mappers';

const VALID_ROLES = new Set<StudioRole>([
  'super_admin',
  'admin',
  'staff',
  'customer',
]);

export const onRequestPatch: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { principal, error } = await requireAdminRole(context, db, [
    'super_admin',
    'admin',
  ]);
  if (error) return error;

  const id = cleanString(context.params.id, 120);
  if (!id) {
    return jsonError('Role ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM user_roles WHERE id = ? LIMIT 1')
    .bind(id)
    .first<DbUserRoleRow>();

  if (!existing) {
    return jsonError('Role record not found.', 404, 'NOT_FOUND');
  }

  const envEmails = getEnvClerkAdminEmails(context.env);
  if (envEmails.has(existing.email.toLowerCase())) {
    return jsonError(
      'This email is managed by CLERK_ADMIN_EMAILS and cannot be modified here.',
      409,
      'ENV_MANAGED_ROLE'
    );
  }

  if (existing.role === 'super_admin' && principal.role !== 'super_admin') {
    return jsonError(
      'Only a Super Admin can modify a Super Admin account.',
      403,
      'FORBIDDEN'
    );
  }

  const body = await parseJsonBody<{
    role?: unknown;
    assignedBranchId?: unknown;
    displayName?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const nextRole =
    body.role !== undefined
      ? (cleanString(body.role, 32) as StudioRole)
      : (existing.role as StudioRole);

  if (!VALID_ROLES.has(nextRole)) {
    return jsonError(
      'Role must be super_admin, admin, staff, or customer.',
      400
    );
  }

  if (nextRole === 'super_admin' && principal.role !== 'super_admin') {
    return jsonError(
      'Only a Super Admin can assign the Super Admin role.',
      403,
      'FORBIDDEN'
    );
  }

  if (
    principal.email.toLowerCase() === existing.email.toLowerCase() &&
    nextRole !== existing.role
  ) {
    return jsonError(
      'You cannot change your own role while signed in.',
      400,
      'SELF_DEMOTION_BLOCKED'
    );
  }

  if (existing.role === 'super_admin' && nextRole !== 'super_admin') {
    const countRes = await db
      .prepare("SELECT COUNT(*) AS count FROM user_roles WHERE role = 'super_admin'")
      .first<{ count: number }>();
    const totalSuperAdmins = (countRes?.count ?? 0) + envEmails.size;
    if (totalSuperAdmins <= 1) {
      return jsonError(
        'At least one Super Admin must remain active.',
        409,
        'LAST_SUPER_ADMIN'
      );
    }
  }

  let nextBranchId: BranchId | null =
    (existing.assigned_branch_id as BranchId | null) ?? null;
  if (body.assignedBranchId !== undefined) {
    if (body.assignedBranchId === null || body.assignedBranchId === '') {
      nextBranchId = null;
    } else if (isValidBranchId(body.assignedBranchId)) {
      nextBranchId = body.assignedBranchId;
    } else {
      return jsonError('Assigned branch must be calaca or lemery.', 400);
    }
  }

  const nextDisplayName =
    body.displayName !== undefined
      ? cleanNullableString(body.displayName, 140)
      : existing.display_name;

  await db
    .prepare(
      `UPDATE user_roles
       SET role = ?,
           assigned_branch_id = ?,
           display_name = ?,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
    .bind(nextRole, nextBranchId, nextDisplayName, id)
    .run();

  const updated = await db
    .prepare('SELECT * FROM user_roles WHERE id = ? LIMIT 1')
    .bind(id)
    .first<DbUserRoleRow>();

  await writeAuditLog(db, {
    branchId: nextBranchId,
    action: 'user_role_updated',
    entityType: 'user_roles',
    entityId: id,
    summary: `${principal.email} updated ${existing.email} from "${existing.role}" to "${nextRole}".`,
  });

  if (!updated) {
    return jsonError('Role record not found after update.', 404);
  }

  return jsonOk({ role: mapUserRoleRow(updated) });
};

export const onRequestDelete: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { principal, error } = await requireAdminRole(context, db, [
    'super_admin',
    'admin',
  ]);
  if (error) return error;

  const id = cleanString(context.params.id, 120);
  if (!id) {
    return jsonError('Role ID is required.', 400);
  }

  const existing = await db
    .prepare('SELECT * FROM user_roles WHERE id = ? LIMIT 1')
    .bind(id)
    .first<DbUserRoleRow>();

  if (!existing) {
    return jsonError('Role record not found.', 404, 'NOT_FOUND');
  }

  const envEmails = getEnvClerkAdminEmails(context.env);
  if (envEmails.has(existing.email.toLowerCase())) {
    return jsonError(
      'This email is managed by CLERK_ADMIN_EMAILS and cannot be deleted here.',
      409,
      'ENV_MANAGED_ROLE'
    );
  }

  if (existing.role === 'super_admin' && principal.role !== 'super_admin') {
    return jsonError(
      'Only a Super Admin can remove a Super Admin account.',
      403,
      'FORBIDDEN'
    );
  }

  if (principal.email.toLowerCase() === existing.email.toLowerCase()) {
    return jsonError(
      'You cannot remove your own active access.',
      400,
      'SELF_REMOVAL_BLOCKED'
    );
  }

  if (existing.role === 'super_admin') {
    const countRes = await db
      .prepare("SELECT COUNT(*) AS count FROM user_roles WHERE role = 'super_admin'")
      .first<{ count: number }>();
    const totalSuperAdmins = (countRes?.count ?? 0) + envEmails.size;
    if (totalSuperAdmins <= 1) {
      return jsonError(
        'At least one Super Admin must remain active.',
        409,
        'LAST_SUPER_ADMIN'
      );
    }
  }

  await db.prepare('DELETE FROM user_roles WHERE id = ?').bind(id).run();

  await writeAuditLog(db, {
    action: 'user_role_removed',
    entityType: 'user_roles',
    entityId: id,
    summary: `${principal.email} removed studio role for ${existing.email}.`,
  });

  return jsonOk({ deletedId: id });
};
