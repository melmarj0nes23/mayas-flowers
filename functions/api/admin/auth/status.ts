import type { AdminAuthStatus } from '../../../../src/types/admin';
import {
  getEnvClerkAdminEmails,
  hasEnvPasscode,
  resolveAdminPrincipal,
} from '../../../lib/auth';
import { jsonOk, requireDb, type PagesFunction } from '../../../lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  const envPasscodeConfigured = hasEnvPasscode(context.env);
  const envClerkAdminsConfigured = getEnvClerkAdminEmails(context.env).size > 0;

  const integrations = {
    d1Configured: Boolean(db),
    clerkConfigured: Boolean(context.env.CLERK_SECRET_KEY),
    resendConfigured: Boolean(context.env.RESEND_API_KEY),
    r2Configured: Boolean(context.env.PRIVATE_DOCS_R2),
  };

  if (!db) {
    const body: AdminAuthStatus = {
      authenticated: false,
      d1Available: false,
      needsInitialClaim: false,
      canClaimClerkOwner: false,
      envPasscodeConfigured,
      integrations,
    };
    return jsonOk(body);
  }

  try {
    const [credCount, roleAdminCount, principal] = await Promise.all([
      db
        .prepare('SELECT COUNT(*) AS count FROM admin_credentials')
        .first<{ count: number }>(),
      db
        .prepare(
          "SELECT COUNT(*) AS count FROM user_roles WHERE role IN ('super_admin', 'admin')"
        )
        .first<{ count: number }>(),
      resolveAdminPrincipal(context, db),
    ]);

    const hasDbCredential = (credCount?.count ?? 0) > 0;
    const hasDbAdminRole = (roleAdminCount?.count ?? 0) > 0;
    const hasAnyAdmin =
      envPasscodeConfigured ||
      envClerkAdminsConfigured ||
      hasDbCredential ||
      hasDbAdminRole;

    const body: AdminAuthStatus = {
      authenticated: Boolean(principal),
      d1Available: true,
      needsInitialClaim: !hasAnyAdmin,
      canClaimClerkOwner: !hasAnyAdmin && integrations.clerkConfigured,
      envPasscodeConfigured,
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
      needsInitialClaim: false,
      canClaimClerkOwner: false,
      envPasscodeConfigured,
      integrations,
    };
    return jsonOk(body);
  }
};
