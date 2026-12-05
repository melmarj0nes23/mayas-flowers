import type { AdminAuthStatus } from '../../../../src/types/admin';
import {
  getEnvClerkAdminEmails,
  resolveAdminPrincipal,
} from '../../../lib/auth';
import { jsonOk, requireDb, type PagesFunction } from '../../../lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  const envClerkAdminsConfigured = getEnvClerkAdminEmails(context.env).size > 0;

  const integrations = {
    d1Configured: Boolean(db),
    clerkConfigured: Boolean(context.env.CLERK_SECRET_KEY),
    resendConfigured: Boolean(context.env.RESEND_API_KEY),
    r2Configured: Boolean(context.env.R2_BUCKET),
  };

  if (!db) {
    const body: AdminAuthStatus = {
      authenticated: false,
      d1Available: false,
      canClaimClerkOwner: false,
      integrations,
    };
    return jsonOk(body);
  }

  try {
    const [roleAdminCount, principal] = await Promise.all([
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM user_roles WHERE role IN ('super_admin', 'admin')"
        )
        .first<{ count: number }>(),
      resolveAdminPrincipal(context, db),
    ]);

    const hasDbAdminRole = (roleAdminCount?.count ?? 0) > 0;
    const hasAnyAdmin = envClerkAdminsConfigured || hasDbAdminRole;

    const body: AdminAuthStatus = {
      authenticated: Boolean(principal),
      d1Available: true,
      canClaimClerkOwner: !hasAnyAdmin && integrations.clerkConfigured,
      ...(principal
        ? {
            currentRole: principal.role,
            currentEmail: principal.email,
            authMethod: principal.authMethod,
          }
        : {}),
      integrations,
    };
    return jsonOk(body);
  } catch {
    const body: AdminAuthStatus = {
      authenticated: false,
      d1Available: false,
      canClaimClerkOwner: false,
      integrations,
    };
    return jsonOk(body);
  }
};
