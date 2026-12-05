import type { AdminAuthStatus } from '../../../../src/types/admin';
import { isAuthorizedAdminRequest } from '../../../lib/auth';
import { jsonOk, requireDb, type PagesFunction } from '../../../lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  const envPasscodeConfigured = Boolean(
    context.env.ADMIN_PASSCODE && context.env.ADMIN_PASSCODE.trim().length >= 8
  );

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
      envPasscodeConfigured,
      integrations,
    };
    return jsonOk(body);
  }

  try {
    const credCount = await db
      .prepare('SELECT COUNT(*) AS count FROM admin_credentials')
      .first<{ count: number }>();

    const authenticated = await isAuthorizedAdminRequest(context, db);
    const hasDbCredential = (credCount?.count ?? 0) > 0;

    const body: AdminAuthStatus = {
      authenticated,
      d1Available: true,
      needsInitialClaim: !envPasscodeConfigured && !hasDbCredential,
      envPasscodeConfigured,
      integrations,
    };
    return jsonOk(body);
  } catch {
    const body: AdminAuthStatus = {
      authenticated: false,
      d1Available: false,
      needsInitialClaim: false,
      envPasscodeConfigured,
      integrations,
    };
    return jsonOk(body);
  }
};
