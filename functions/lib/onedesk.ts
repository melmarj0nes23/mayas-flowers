import type { Env } from './cloudflare';
import type { EmailBranchDetails } from './resend';

export const DEFAULT_ONEDESK_WEBHOOK_URL =
  'https://onedesk.bruc975.workers.dev/webhooks/website/mayas-flowers-web';
const WEBHOOK_TIMEOUT_MS = 4000;

export interface OneDeskInquiryItem {
  name: string;
  quantity: number;
}

export interface OneDeskInquiryPayload {
  inquiryId: string;
  branch: EmailBranchDetails;
  customerName: string;
  customerEmail: string | null;
  phone: string | null;
  occasion: string | null;
  preferredDate: string | null;
  targetBudget: string | null;
  customerNotes: string;
  finalMessage: string;
  items: OneDeskInquiryItem[];
}

export interface OneDeskWebhookBody {
  name: string;
  contact: string;
  phone?: string;
  email?: string;
  message: string;
}

export interface OneDeskDispatchResult {
  ok: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
  allowClientFallback?: boolean;
  body?: OneDeskWebhookBody;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(lower) || /^10\./.test(lower) || /^169\.254\./.test(lower)) {
    return true;
  }
  if (/^192\.168\./.test(lower)) {
    return true;
  }
  const match172 = /^172\.(\d{1,3})\./.exec(lower);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }
  return false;
}

function resolveWebhookUrl(env: Env): { url: string | null; isDefault: boolean } {
  const configured = env.ONEDESK_WEBHOOK_URL?.trim();
  if (configured && configured.toLowerCase() === 'disabled') {
    return { url: null, isDefault: false };
  }
  const rawUrl = configured || DEFAULT_ONEDESK_WEBHOOK_URL;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return { url: null, isDefault: false };
    }
    if (isBlockedPrivateHost(parsed.hostname)) {
      return { url: null, isDefault: false };
    }
    const normalized = parsed.toString();
    return {
      url: normalized,
      isDefault: normalized === DEFAULT_ONEDESK_WEBHOOK_URL,
    };
  } catch {
    return { url: null, isDefault: false };
  }
}

export function buildOneDeskWebhookBody(
  payload: OneDeskInquiryPayload
): OneDeskWebhookBody {
  const refCode = payload.inquiryId.slice(0, 8).toUpperCase();
  const contact =
    [payload.phone, payload.customerEmail].filter(Boolean).join(' · ') ||
    'Not provided';

  const metaLines = [
    `Ref: ${refCode}`,
    `Branch: ${payload.branch.name}`,
    payload.phone ? `Phone: ${payload.phone}` : null,
    payload.customerEmail ? `Email: ${payload.customerEmail}` : null,
    payload.occasion ? `Occasion: ${payload.occasion}` : null,
    payload.preferredDate ? `Preferred Date: ${payload.preferredDate}` : null,
    payload.targetBudget ? `Target Budget: ${payload.targetBudget}` : null,
  ].filter(Boolean);

  const message = [metaLines.join('\n'), payload.finalMessage]
    .filter(Boolean)
    .join('\n\n');

  return {
    name: payload.customerName,
    contact,
    ...(payload.phone ? { phone: payload.phone } : {}),
    ...(payload.customerEmail ? { email: payload.customerEmail } : {}),
    message,
  };
}

export async function forwardInquiryToOneDesk(
  env: Env,
  payload: OneDeskInquiryPayload
): Promise<OneDeskDispatchResult> {
  const { url: webhookUrl, isDefault } = resolveWebhookUrl(env);
  if (!webhookUrl) {
    return { ok: false, skipped: true };
  }

  const body = buildOneDeskWebhookBody(payload);
  const secret = env.ONEDESK_WEBHOOK_SECRET?.trim();
  const canFallbackInBrowser = isDefault && !secret;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'MayasFlowerShop-Webhook/1.0',
  };

  if (secret) {
    headers['X-Webhook-Secret'] = secret;
    headers['Authorization'] = `Bearer ${secret}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);

  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      redirect: 'error',
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `OneDesk responded with HTTP ${response.status}.`,
        allowClientFallback: canFallbackInBrowser,
        body: canFallbackInBrowser ? body : undefined,
      };
    }

    return { ok: true, status: response.status };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'OneDesk webhook request timed out.'
        : 'Unable to reach OneDesk webhook endpoint.';
    return {
      ok: false,
      error: message,
      allowClientFallback: canFallbackInBrowser,
      body: canFallbackInBrowser ? body : undefined,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
