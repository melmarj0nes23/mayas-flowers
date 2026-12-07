export interface D1Meta {
  changed_db?: boolean;
  changes?: number;
  duration?: number;
  last_row_id?: number;
  rows_read?: number;
  rows_written?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  error?: string;
  meta: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[]
  ): Promise<D1Result<T>[]>;
}

export interface R2HttpMetadata {
  contentType?: string;
  cacheControl?: string;
}

export interface R2PutOptions {
  httpMetadata?: R2HttpMetadata;
  customMetadata?: Record<string, string>;
}

export interface R2Bucket {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream | Blob | string | null,
    options?: R2PutOptions
  ): Promise<unknown>;
  delete?(keys: string | string[]): Promise<void>;
}

export interface Env {
  DB?: D1Database;
  CLERK_SECRET_KEY?: string;
  CLERK_PUBLISHABLE_KEY?: string;
  VITE_CLERK_PUBLISHABLE_KEY?: string;
  CLERK_JWT_KEY?: string;
  CLERK_ADMIN_EMAILS?: string;
  RESEND_API_KEY?: string;
  R2_BUCKET?: R2Bucket;
  R2_PUBLIC_BASE_URL?: string;
  ONEDESK_WEBHOOK_URL?: string;
  ONEDESK_WEBHOOK_SECRET?: string;
}

export interface PagesEventContext<
  TEnv = Env,
  TParams extends Record<string, string> = Record<string, string>,
> {
  request: Request;
  env: TEnv;
  params: TParams;
  data: Record<string, unknown>;
  next: (input?: Request | string, init?: RequestInit) => Promise<Response>;
  waitUntil: (promise: Promise<unknown>) => void;
}

export type PagesFunction<
  TEnv = Env,
  TParams extends Record<string, string> = Record<string, string>,
> = (context: PagesEventContext<TEnv, TParams>) => Response | Promise<Response>;

export function jsonOk<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function jsonError(
  message: string,
  status = 400,
  code?: string
): Response {
  return new Response(
    JSON.stringify({
      error: message,
      ...(code ? { code } : {}),
    }),
    {
      status,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    }
  );
}

export function requireDb(env: Env): D1Database | null {
  if (!env || !env.DB || typeof env.DB.prepare !== 'function') {
    return null;
  }
  return env.DB;
}

export async function parseJsonBody<T extends Record<string, unknown>>(
  request: Request
): Promise<T | null> {
  const contentType = request.headers.get('Content-Type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return null;
  }
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

export function cleanString(
  value: unknown,
  maxLength = 500
): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

export function cleanNullableString(
  value: unknown,
  maxLength = 500
): string | null {
  const cleaned = cleanString(value, maxLength);
  return cleaned.length > 0 ? cleaned : null;
}

export function isValidBranchId(value: unknown): value is 'calaca' | 'lemery' {
  return value === 'calaca' || value === 'lemery';
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function newId(): string {
  return crypto.randomUUID();
}

export function sanitizePublicImageUrl(
  value: unknown,
  maxLength = 600
): string | null {
  const cleaned = cleanString(value, maxLength);
  if (!cleaned) return null;

  // Permit rooted local asset paths like /src/assets/... or /assets/...
  if (cleaned.startsWith('/') && !cleaned.startsWith('//')) {
    return cleaned;
  }

  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
