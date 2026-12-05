import type {
  AdminRolesResponse,
  AdminUnassignedCustomer,
  AdminUserRole,
  StudioRole,
} from '../../../../src/types/admin';
import type { BranchId } from '../../../../src/types/storefront';
import { writeAuditLog } from '../../../lib/audit';
import { getEnvClerkAdminEmails, requireAdminRole } from '../../../lib/auth';
import {
  cleanNullableString,
  cleanString,
  isValidBranchId,
  isValidEmail,
  jsonError,
  jsonOk,
  newId,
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

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { error } = await requireAdminRole(context, db, ['super_admin', 'admin']);
  if (error) return error;

  const [rolesRes, customersRes] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM user_roles
         ORDER BY CASE role
           WHEN 'super_admin' THEN 1
           WHEN 'admin' THEN 2
           WHEN 'staff' THEN 3
           ELSE 4
         END ASC, lower(email) ASC`
      )
      .all<DbUserRoleRow>(),
    db
      .prepare(
        `SELECT id, clerk_user_id, name, email, preferred_branch_id, created_at
         FROM customers
         WHERE lower(email) NOT IN (SELECT lower(email) FROM user_roles)
         ORDER BY CASE WHEN clerk_user_id IS NOT NULL THEN 0 ELSE 1 END, created_at DESC
         LIMIT 100`
      )
      .all<{
        id: string;
        clerk_user_id: string | null;
        name: string;
        email: string;
        preferred_branch_id: string | null;
        created_at: string;
      }>(),
  ]);

  const envEmails = getEnvClerkAdminEmails(context.env);
  const existingEmailSet = new Set<string>();
  const roles: AdminUserRole[] = [];

  for (const row of rolesRes.results ?? []) {
    const normalizedEmail = row.email.toLowerCase();
    existingEmailSet.add(normalizedEmail);
    roles.push(mapUserRoleRow(row, envEmails.has(normalizedEmail)));
  }

  for (const envEmail of envEmails) {
    if (!existingEmailSet.has(envEmail)) {
      roles.unshift({
        id: `env:${envEmail}`,
        clerkUserId: null,
        email: envEmail,
        displayName: 'Env Allowlist Super Admin',
        role: 'super_admin',
        assignedBranchId: null,
        invitedByEmail: 'CLERK_ADMIN_EMAILS',
        isEnvManaged: true,
        createdAt: '',
        updatedAt: '',
      });
    }
  }

  const unassignedCustomers: AdminUnassignedCustomer[] = (
    customersRes.results ?? []
  )
    .filter((c) => !envEmails.has(c.email.toLowerCase()))
    .map((c) => ({
      id: c.id,
      clerkUserId: c.clerk_user_id,
      name: c.name,
      email: c.email,
      preferredBranchId: (c.preferred_branch_id as BranchId | null) ?? null,
      createdAt: c.created_at,
    }));

  const payload: AdminRolesResponse = {
    roles,
    unassignedCustomers,
  };
  return jsonOk(payload);
};

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }
  const { principal, error } = await requireAdminRole(context, db, [
    'super_admin',
    'admin',
  ]);
  if (error) return error;

  const body = await parseJsonBody<{
    email?: unknown;
    displayName?: unknown;
    role?: unknown;
    assignedBranchId?: unknown;
  }>(context.request);

  if (!body) {
    return jsonError('Valid JSON request body is required.', 400);
  }

  const email = cleanString(body.email, 200).toLowerCase();
  if (!isValidEmail(email)) {
    return jsonError('A valid email address is required.', 400);
  }

  const role = cleanString(body.role, 32) as StudioRole;
  if (!VALID_ROLES.has(role)) {
    return jsonError(
      'Role must be super_admin, admin, staff, or customer.',
      400
    );
  }

  let assignedBranchId: BranchId | null = null;
  if (
    body.assignedBranchId !== undefined &&
    body.assignedBranchId !== null &&
    body.assignedBranchId !== ''
  ) {
    if (!isValidBranchId(body.assignedBranchId)) {
      return jsonError('Assigned branch must be calaca or lemery.', 400);
    }
    assignedBranchId = body.assignedBranchId;
  }

  const envEmails = getEnvClerkAdminEmails(context.env);
  if (envEmails.has(email)) {
    return jsonError(
      'This email is managed by the CLERK_ADMIN_EMAILS environment variable and always holds super_admin access.',
      409,
      'ENV_MANAGED_ROLE'
    );
  }

  if (role === 'super_admin' && principal.role !== 'super_admin') {
    return jsonError(
      'Only a Super Admin can assign the Super Admin role.',
      403,
      'FORBIDDEN'
    );
  }

  const existing = await db
    .prepare('SELECT * FROM user_roles WHERE lower(email) = ? LIMIT 1')
    .bind(email)
    .first<DbUserRoleRow>();

  if (existing) {
    if (existing.role === 'super_admin' && principal.role !== 'super_admin') {
      return jsonError(
        'Only a Super Admin can modify a Super Admin account.',
        403,
        'FORBIDDEN'
      );
    }
    if (
      principal.email.toLowerCase() === email &&
      role !== existing.role
    ) {
      return jsonError(
        'You cannot change your own role while signed in.',
        400,
        'SELF_DEMOTION_BLOCKED'
      );
    }
    if (existing.role === 'super_admin' && role !== 'super_admin') {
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
  }

  const customerMatch = await db
    .prepare('SELECT clerk_user_id, name FROM customers WHERE lower(email) = ? LIMIT 1')
    .bind(email)
    .first<{ clerk_user_id: string | null; name: string }>();

  const displayName =
    cleanNullableString(body.displayName, 140) ??
    customerMatch?.name ??
    existing?.display_name ??
    null;

  const id = existing?.id ?? newId();
  const clerkUserId = customerMatch?.clerk_user_id ?? existing?.clerk_user_id ?? null;

  await db
    .prepare(
      `INSERT INTO user_roles (
        id, clerk_user_id, email, display_name, role, assigned_branch_id, invited_by_email
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(email) DO UPDATE SET
        clerk_user_id = COALESCE(user_roles.clerk_user_id, excluded.clerk_user_id),
        display_name = COALESCE(excluded.display_name, user_roles.display_name),
        role = excluded.role,
        assigned_branch_id = excluded.assigned_branch_id,
        invited_by_email = excluded.invited_by_email,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
    )
    .bind(
      id,
      clerkUserId,
      email,
      displayName,
      role,
      assignedBranchId,
      principal.email
    )
    .run();

  const saved = await db
    .prepare('SELECT * FROM user_roles WHERE lower(email) = ? LIMIT 1')
    .bind(email)
    .first<DbUserRoleRow>();

  await writeAuditLog(db, {
    branchId: assignedBranchId,
    action: existing ? 'user_role_updated' : 'user_role_assigned',
    entityType: 'user_roles',
    entityId: saved?.id ?? id,
    summary: `${principal.email} set ${email} to role "${role}".`,
  });

  if (!saved) {
    return jsonError('Failed to retrieve saved role.', 500);
  }

  return jsonOk({ role: mapUserRoleRow(saved) }, existing ? 200 : 201);
};
