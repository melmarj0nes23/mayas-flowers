const ONEDESK_PUBLIC_WEBHOOK_URL =
  'https://onedesk.bruc975.workers.dev/webhooks/website/mayas-flowers-web';

export interface OneDeskFallbackPayload {
  name: string;
  contact: string;
  phone?: string;
  email?: string;
  message: string;
}

/**
 * Fires a best-effort browser POST to OneDesk only when the server reported
 * that server-side forwarding failed (for instance when Cloudflare blocks
 * same-account Pages Function -> workers.dev fetches).
 */
export function sendOneDeskBrowserFallback(
  payload: OneDeskFallbackPayload | undefined
): void {
  if (!payload || !payload.name || !payload.contact || !payload.message) {
    return;
  }

  void fetch(ONEDESK_PUBLIC_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: payload.name,
      contact: payload.contact,
      ...(payload.phone ? { phone: payload.phone } : {}),
      ...(payload.email ? { email: payload.email } : {}),
      message: payload.message,
    }),
    keepalive: true,
  }).catch(() => {
    // Non-blocking fallback; inquiry is already persisted in studio D1.
  });
}
