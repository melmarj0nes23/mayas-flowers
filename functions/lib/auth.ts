import { fetchClerkUserProfile, verifyClerkSessionToken } from './clerk';
import { jsonError, type D1Database, type Env, type PagesEventContext } from './cloudflare';

const encoder = new TextEncoder();
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

interface TokenPayload {
  sub: 'studio-admin';
  iat: number;
  exp: number;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) return new Uint8Array();
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

export async function hashPasscode(
  passcode: string,
  existingSaltHex?: string
): Promise<{ hashHex: string; saltHex: string }> {
  const salt = existingSaltHex
    ? fromHex(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const saltCopy = new Uint8Array(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltCopy,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return {
    hashHex: toHex(new Uint8Array(derived)),
    saltHex: toHex(saltCopy),
  };
}

export async function verifyPasscodeHash(
  passcode: string,
  expectedHashHex: string,
  saltHex: string
): Promise<boolean> {
  const { hashHex } = await hashPasscode(passcode, saltHex);
  return constantTimeEqual(hashHex, expectedHashHex);
}

export async function getOrCreateSessionSecret(
  db: D1Database,
  env: Env
): Promise<string> {
  if (env.ADMIN_SESSION_SECRET && env.ADMIN_SESSION_SECRET.trim().length >= 16) {
    return env.ADMIN_SESSION_SECRET.trim();
  }

  const row = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind('admin_session_secret')
    .first<{ value: string }>();

  if (row?.value && row.value.length >= 32) {
    return row.value;
  }

  const generated = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await db
    .prepare(
      `INSERT OR IGNORE INTO app_settings (key, value, updated_at)
       VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`
    )
    .bind('admin_session_secret', generated)
    .run();

  const stored = await db
    .prepare('SELECT value FROM app_settings WHERE key = ?')
    .bind('admin_session_secret')
    .first<{ value: string }>();

  return stored?.value || generated;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function createAdminSessionToken(
  secret: string
): Promise<{ token: string; expiresAt: string }> {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + SESSION_TTL_SECONDS;
  const payload: TokenPayload = {
    sub: 'studio-admin',
    iat: nowSec,
    exp: expSec,
  };
  const payloadEncoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(payloadEncoded)
  );
  const sigEncoded = toBase64Url(new Uint8Array(signature));
  return {
    token: `${payloadEncoded}.${sigEncoded}`,
    expiresAt: new Date(expSec * 1000).toISOString(),
  };
}

export async function verifyAdminSessionToken(
  token: string,
  secret: string
): Promise<boolean> {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadEncoded, sigEncoded] = parts;
  if (!payloadEncoded || !sigEncoded) return false;

  const sigBytes = fromBase64Url(sigEncoded);
  if (!sigBytes) return false;

  const key = await importHmacKey(secret);
  const sigBuffer = new Uint8Array(sigBytes);
  const validSig = await crypto.subtle.verify(
    'HMAC',
    key,
    sigBuffer,
    encoder.encode(payloadEncoded)
  );
  if (!validSig) return false;

  const payloadBytes = fromBase64Url(payloadEncoded);
  if (!payloadBytes) return false;

  try {
    const parsed = JSON.parse(
      new TextDecoder().decode(payloadBytes)
    ) as TokenPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    return (
      parsed.sub === 'studio-admin' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > nowSec
    );
  } catch {
    return false;
  }
}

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
  clerkUserId: string | null;
  authMethod: 'passcode' | 'clerk';
}

export function hasEnvPasscode(env: Env): boolean {
  return Boolean(env.ADMIN_PASSCODE && env.ADMIN_PASSCODE.trim().length >= 8);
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
  const token = extractBearerToken(context.request);
  if (!token) return null;

  const segmentCount = token.split('.').length;
  if (segmentCount === 2) {
    const secret = await getOrCreateSessionSecret(db, context.env);
    const valid = await verifyAdminSessionToken(token, secret);
    if (!valid) return null;
    return {
      role: 'super_admin',
      email: 'studio-passcode',
      clerkUserId: null,
      authMethod: 'passcode',
    };
  }

  if (segmentCount === 3 && context.env.CLERK_SECRET_KEY) {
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
