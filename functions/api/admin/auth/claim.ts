import {
  createAdminSessionToken,
  getOrCreateSessionSecret,
  hashPasscode,
} from '../../../lib/auth';
import { writeAuditLog } from '../../../lib/audit';
import {
  cleanString,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireDb,
  type PagesFunction,
} from '../../../lib/cloudflare';

export const onRequestPost: PagesFunction = async (context) => {
  const db = requireDb(context.env);
  if (!db) {
    return jsonError('D1 database binding DB is not configured.', 503, 'D1_MISSING');
  }

  if (
    context.env.ADMIN_PASSCODE &&
    context.env.ADMIN_PASSCODE.trim().length >= 8
  ) {
    return jsonError(
      'Admin passcode is managed via ADMIN_PASSCODE environment secret.',
      409,
      'ENV_PASSCODE_SET'
    );
  }

  const existing = await db
    .prepare('SELECT COUNT(*) AS count FROM admin_credentials')
    .first<{ count: number }>();
  if ((existing?.count ?? 0) > 0) {
    return jsonError(
      'Studio admin passcode has already been claimed.',
      409,
      'ALREADY_CLAIMED'
    );
  }

  const body = await parseJsonBody<{ passcode?: unknown }>(context.request);
  const passcode = cleanString(body?.passcode, 128);
  if (passcode.length < 8) {
    return jsonError(
      'Passcode must be at least 8 characters long.',
      400,
      'WEAK_PASSCODE'
    );
  }

  const { hashHex, saltHex } = await hashPasscode(passcode);
  await db
    .prepare(
      `INSERT INTO admin_credentials (id, passcode_hash, salt)
       VALUES (?, ?, ?)`
    )
    .bind('primary-studio-admin', hashHex, saltHex)
    .run();

  await writeAuditLog(db, {
    action: 'admin_claimed',
    entityType: 'admin_credentials',
    entityId: 'primary-studio-admin',
    summary: 'Initial studio admin passcode configured.',
  });

  const secret = await getOrCreateSessionSecret(db, context.env);
  const session = await createAdminSessionToken(secret);

  return jsonOk(
    {
      token: session.token,
      expiresAt: session.expiresAt,
    },
    201
  );
};
