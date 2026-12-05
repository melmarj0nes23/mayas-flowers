import type { Env } from './cloudflare';

const encoder = new TextEncoder();
const jwksCache = new Map<string, { key: CryptoKey; cachedAt: number }>();
const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;

interface ClerkJwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

export interface VerifiedClerkClaims {
  sub: string;
  exp: number;
  nbf?: number;
  iss?: string;
  azp?: string;
}

export interface ClerkUserProfile {
  clerkUserId: string;
  email: string;
  name: string;
  phone: string | null;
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

async function importPemPublicKey(pem: string): Promise<CryptoKey> {
  const cleaned = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return crypto.subtle.importKey(
    'spki',
    bytes.buffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
}

async function getClerkSigningKey(
  kid: string | undefined,
  env: Env
): Promise<CryptoKey | null> {
  if (env.CLERK_JWT_KEY && env.CLERK_JWT_KEY.trim().length > 0) {
    try {
      return await importPemPublicKey(env.CLERK_JWT_KEY);
    } catch {
      return null;
    }
  }

  if (!env.CLERK_SECRET_KEY) {
    return null;
  }

  const cacheKey = kid ?? 'default';
  const cached = jwksCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < JWKS_CACHE_TTL_MS) {
    return cached.key;
  }

  // Strictly call Clerk's official JWKS endpoint (no arbitrary iss URL fetching)
  const response = await fetch('https://api.clerk.com/v1/jwks', {
    headers: {
      Authorization: `Bearer ${env.CLERK_SECRET_KEY}`,
    },
  });
  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    keys?: Array<JsonWebKey & { kid?: string; alg?: string; kty?: string }>;
  };
  const keys = data.keys ?? [];
  const matching =
    (kid ? keys.find((k) => k.kid === kid) : keys[0]) ?? keys[0];
  if (!matching || matching.kty !== 'RSA') {
    return null;
  }

  const imported = await crypto.subtle.importKey(
    'jwk',
    matching,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  jwksCache.set(cacheKey, { key: imported, cachedAt: Date.now() });
  return imported;
}

export async function verifyClerkSessionToken(
  token: string,
  env: Env
): Promise<VerifiedClerkClaims | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  if (!headerB64 || !payloadB64 || !sigB64) return null;

  const headerBytes = fromBase64Url(headerB64);
  const payloadBytes = fromBase64Url(payloadB64);
  const sigBytes = fromBase64Url(sigB64);
  if (!headerBytes || !payloadBytes || !sigBytes) return null;

  let header: ClerkJwtHeader;
  let claims: VerifiedClerkClaims;
  try {
    header = JSON.parse(new TextDecoder().decode(headerBytes)) as ClerkJwtHeader;
    claims = JSON.parse(
      new TextDecoder().decode(payloadBytes)
    ) as VerifiedClerkClaims;
  } catch {
    return null;
  }

  if (header.alg !== 'RS256') return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== 'number' || claims.exp <= nowSec - 10) {
    return null;
  }
  if (typeof claims.nbf === 'number' && claims.nbf > nowSec + 30) {
    return null;
  }
  if (typeof claims.sub !== 'string' || !claims.sub.startsWith('user_')) {
    return null;
  }

  const signingKey = await getClerkSigningKey(header.kid, env);
  if (!signingKey) return null;

  const verified = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    signingKey,
    new Uint8Array(sigBytes),
    encoder.encode(`${headerB64}.${payloadB64}`)
  );

  return verified ? claims : null;
}

export async function fetchClerkUserProfile(
  clerkUserId: string,
  clerkSecretKey: string
): Promise<ClerkUserProfile | null> {
  if (!clerkUserId.startsWith('user_') || !clerkSecretKey) {
    return null;
  }

  const response = await fetch(
    `https://api.clerk.com/v1/users/${encodeURIComponent(clerkUserId)}`,
    {
      headers: {
        Authorization: `Bearer ${clerkSecretKey}`,
      },
    }
  );
  if (!response.ok) {
    return null;
  }

  const user = (await response.json()) as {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    username?: string | null;
    primary_email_address_id?: string | null;
    email_addresses?: Array<{ id: string; email_address: string }>;
    primary_phone_number_id?: string | null;
    phone_numbers?: Array<{ id: string; phone_number: string }>;
  };

  const primaryEmail =
    user.email_addresses?.find((e) => e.id === user.primary_email_address_id)
      ?.email_address ?? user.email_addresses?.[0]?.email_address;

  if (!primaryEmail) {
    return null;
  }

  const primaryPhone =
    user.phone_numbers?.find((p) => p.id === user.primary_phone_number_id)
      ?.phone_number ??
    user.phone_numbers?.[0]?.phone_number ??
    null;

  const fullName = [user.first_name, user.last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')
    .trim();

  return {
    clerkUserId: user.id,
    email: primaryEmail.trim().toLowerCase(),
    name: fullName || user.username || primaryEmail.split('@')[0],
    phone: primaryPhone,
  };
}
