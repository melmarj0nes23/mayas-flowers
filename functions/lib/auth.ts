import { fetchClerkUserProfile, verifyClerkSessionToken } from './clerk';
import { jsonError, type D1Database, type Env, type PagesEventContext } from './cloudflare';

export function extractBearerToken(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

export type AdminRole = 'super_admin' | 'admin' | 'staff';

export interface AdminPrincipal {
  role: AdminRole;
  email: string;
  clerkUserId: string;
  authMethod: 'clerk';
}

export function getEnvClerkAdminEmails(env: Env): Set<string> {
  if (!env.CLERK_ADMIN_EMAILS) return new Set();
  return new Set(
    env.CLERK_ADMIN_EMAILS.split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function resolveAdminPrincipal(
  context: PagesEventContext,
  db: D1Database
): Promise<AdminPrincipal | null> {
  if (!context.env.CLERK_SECRET_KEY) {
    return null;
  }

  const token = extractBearerToken(context.request);
  if (!token || token.split('.').length !== 3) {
    return null;
  }

  const claims = await verifyClerkSessionToken(token, context.env);
  if (!claims) return null;

  const profile = await fetchClerkUserProfile(
    claims.sub,
    context.env.CLERK_SECRET_KEY
  );
  if (!profile) return null;

  const envEmails = getEnvClerkAdminEmails(context.env);
  if (envEmails.has(profile.email)) {
    return {
      role: 'super_admin',
      email: profile.email,
      clerkUserId: profile.clerkUserId,
      authMethod: 'clerk',
    };
  }

  const row = await db
    .prepare(
      `SELECT id, clerk_user_id, email, display_name, role
       FROM user_roles
       WHERE clerk_user_id = ? OR lower(email) = ?
       LIMIT 1`
    )
    .bind(profile.clerkUserId, profile.email)
    .first<{
      id: string;
      clerk_user_id: string | null;
      email: string;
      display_name: string | null;
      role: string;
    }>();

  if (
    row &&
    (row.role === 'super_admin' ||
      row.role === 'admin' ||
      row.role === 'staff')
  ) {
    if (!row.clerk_user_id || (!row.display_name && profile.name)) {
      await db
        .prepare(
          `UPDATE user_roles
           SET clerk_user_id = COALESCE(clerk_user_id, ?),
               display_name = COALESCE(NULLIF(display_name, ''), ?),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?`
        )
        .bind(profile.clerkUserId, profile.name, row.id)
        .run();
    }
    return {
      role: row.role,
      email: profile.email,
      clerkUserId: profile.clerkUserId,
      authMethod: 'clerk',
    };
  }

  return null;
}

export async function isAuthorizedAdminRequest(
  context: PagesEventContext,
  db: D1Database
): Promise<boolean> {
  const principal = await resolveAdminPrincipal(context, db);
  return Boolean(principal);
}

export async function requireAdminAuth(
  context: PagesEventContext,
  db: D1Database
): Promise<Response | null> {
  const principal = await resolveAdminPrincipal(context, db);
  if (!principal) {
    return jsonError('Admin authentication required.', 401, 'UNAUTHORIZED');
  }
  return null;
}

export async function requireAdminRole(
  context: PagesEventContext,
  db: D1Database,
  allowedRoles: readonly AdminRole[]
): Promise<
  { principal: AdminPrincipal; error: null } | { principal: null; error: Response }
> {
  const principal = await resolveAdminPrincipal(context, db);
  if (!principal) {
    return {
      principal: null,
      error: jsonError('Admin authentication required.', 401, 'UNAUTHORIZED'),
    };
  }
  if (!allowedRoles.includes(principal.role)) {
    return {
      principal: null,
      error: jsonError(
        'You do not have permission for this studio action.',
        403,
        'FORBIDDEN'
      ),
    };
  }
  return { principal, error: null };
}
