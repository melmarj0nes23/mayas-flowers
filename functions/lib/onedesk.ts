import type { Env } from './cloudflare';
import type { EmailBranchDetails } from './resend';

const DEFAULT_ONEDESK_WEBHOOK_URL =
  'https://onedesk.bruc975.workers.dev/webhooks/website/mayas-flowers-web';
const WEBHOOK_TIMEOUT_MS = 8000;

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

export interface OneDeskDispatchResult {
  ok: boolean;
  skipped?: boolean;
  status?: number;
  error?: string;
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

function resolveWebhookUrl(env: Env): string | null {
  const configured = env.ONEDESK_WEBHOOK_URL?.trim();
  if (configured && configured.toLowerCase() === 'disabled') {
    return null;
  }
  const rawUrl = configured || DEFAULT_ONEDESK_WEBHOOK_URL;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
      return null;
    }
    if (isBlockedPrivateHost(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export async function forwardInquiryToOneDesk(
  env: Env,
  payload: OneDeskInquiryPayload
): Promise<OneDeskDispatchResult> {
  const webhookUrl = resolveWebhookUrl(env);
  if (!webhookUrl) {
    return { ok: false, skipped: true };
  }

  const refCode = payload.inquiryId.slice(0, 8).toUpperCase();
  const subjectParts = [
    'Website Inquiry',
    payload.branch.name,
    payload.occasion || null,
  ].filter(Boolean);

  const body = {
    event: 'inquiry.created',
    source: 'website',
    inquiryId: payload.inquiryId,
    reference: refCode,
    branchId: payload.branch.id,
    branch: payload.branch.name,
    name: payload.customerName,
    customerName: payload.customerName,
    email: payload.customerEmail,
    phone: payload.phone,
    occasion: payload.occasion,
    preferredDate: payload.preferredDate,
    targetBudget: payload.targetBudget,
    subject: subjectParts.join(' · '),
    message: payload.finalMessage,
    notes: payload.customerNotes,
    items: payload.items,
    createdAt: new Date().toISOString(),
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': 'MayasFlowerShop-Webhook/1.0',
  };

  const secret = env.ONEDESK_WEBHOOK_SECRET?.trim();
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
      };
    }

    return { ok: true, status: response.status };
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'OneDesk webhook request timed out.'
        : 'Unable to reach OneDesk webhook endpoint.';
    return { ok: false, error: message };
  } finally {
    clearTimeout(timeoutId);
  }
}
