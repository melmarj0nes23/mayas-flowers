import {
  constantTimeEqual,
  createAdminSessionToken,
  getOrCreateSessionSecret,
  verifyPasscodeHash,
} from '../../../lib/auth';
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

  const body = await parseJsonBody<{ passcode?: unknown }>(context.request);
  const passcode = cleanString(body?.passcode, 128);
  if (!passcode) {
    return jsonError('Passcode is required.', 400, 'VALIDATION_ERROR');
  }

  const envPasscode = context.env.ADMIN_PASSCODE?.trim();
  let verified = false;

  if (envPasscode && envPasscode.length >= 8) {
    verified = constantTimeEqual(passcode, envPasscode);
  } else {
    const cred = await db
      .prepare('SELECT passcode_hash, salt FROM admin_credentials WHERE id = ?')
      .bind('primary-studio-admin')
      .first<{ passcode_hash: string; salt: string }>();

    if (!cred) {
      return jsonError(
        'Studio admin passcode has not been initialized yet.',
        409,
        'NEEDS_CLAIM'
      );
    }

    verified = await verifyPasscodeHash(passcode, cred.passcode_hash, cred.salt);
  }

  if (!verified) {
    return jsonError('Invalid studio passcode.', 401, 'INVALID_CREDENTIALS');
  }

  const secret = await getOrCreateSessionSecret(db, context.env);
  const session = await createAdminSessionToken(secret);

  return jsonOk({
    token: session.token,
    expiresAt: session.expiresAt,
  });
};
