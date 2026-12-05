import { writeAuditLog } from '../../../lib/audit';
import {
  extractBearerToken,
  getEnvClerkAdminEmails,
  hasEnvPasscode,
} from '../../../lib/auth';
import { fetchClerkUserProfile, verifyClerkSessionToken } from '../../../lib/clerk';
import {
  jsonError,
  jsonOk,
  newId,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';
import { mapUserRoleRow, type DbUserRoleRow } from '../../../lib/mappers';

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  if (!context.env.CLERK_SECRET_KEY) {
    return jsonError(
      'Clerk server secret is not configured in this environment.',
      503,
      'CLERK_UNCONFIGURED'
    );
  }

  if (hasEnvPasscode(context.env) || getEnvClerkAdminEmails(context.env).size > 0) {
    return jsonError(
      'An administrator is already configured via environment variables.',
      409,
      'ALREADY_CONFIGURED'
    );
  }

  const [existingCreds, existingRoleAdmins] = await Promise.all([
    db
      .prepare('SELECT COUNT(*) AS count FROM admin_credentials')
      .first<{ count: number }>(),
    db
      .prepare(
        "SELECT COUNT(*) AS count FROM user_roles WHERE role IN ('super_admin', 'admin')"
      )
      .first<{ count: number }>(),
  ]);

  if ((existingCreds?.count ?? 0) > 0 || (existingRoleAdmins?.count ?? 0) > 0) {
    return jsonError(
      'Studio owner access has already been claimed. Sign in as an existing admin to promote additional users.',
      409,
      'ALREADY_CLAIMED'
    );
  }

  const token = extractBearerToken(context.request);
  if (!token) {
    return jsonError('Sign in with your Clerk account first.', 401, 'UNAUTHORIZED');
  }

  const claims = await verifyClerkSessionToken(token, context.env);
  if (!claims) {
    return jsonError('Invalid or expired Clerk session token.', 401, 'UNAUTHORIZED');
  }

  const profile = await fetchClerkUserProfile(
    claims.sub,
    context.env.CLERK_SECRET_KEY
  );
  if (!profile) {
    return jsonError('Unable to verify Clerk user profile.', 401, 'UNAUTHORIZED');
  }

  const roleId = newId();
  await db
    .prepare(
      `INSERT INTO user_roles (id, clerk_user_id, email, display_name, role, invited_by_email)
       VALUES (?, ?, ?, ?, 'super_admin', ?)
       ON CONFLICT(email) DO UPDATE SET
         clerk_user_id = excluded.clerk_user_id,
         display_name = COALESCE(NULLIF(excluded.display_name, ''), user_roles.display_name),
         role = 'super_admin',
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
    )
    .bind(roleId, profile.clerkUserId, profile.email, profile.name, profile.email)
    .run();

  const saved = await db
    .prepare('SELECT * FROM user_roles WHERE lower(email) = ? LIMIT 1')
    .bind(profile.email)
    .first<DbUserRoleRow>();

  await writeAuditLog(db, {
    action: 'clerk_owner_claimed',
    entityType: 'user_roles',
    entityId: saved?.id ?? roleId,
    summary: `Initial Super Admin claimed by Clerk account ${profile.email}.`,
  });

  if (!saved) {
    return jsonError('Failed to save owner role.', 500);
  }

  return jsonOk({ role: mapUserRoleRow(saved) }, 201);
};
