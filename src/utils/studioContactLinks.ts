export function normalizePhoneForUri(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('09') && cleaned.length === 11) {
    return `+63${cleaned.slice(1)}`;
  }
  return cleaned;
}

export function extractFacebookRecipient(facebookUrl: string): string | null {
  try {
    const parsed = new URL(facebookUrl);
    const host = parsed.hostname.toLowerCase();
    const segments = parsed.pathname
      .replace(/^\/+|\/+$/g, '')
      .split('/')
      .filter(Boolean);

    if (host === 'm.me' || host.endsWith('.m.me')) {
      return segments[0] ?? null;
    }
    if (host.includes('messenger.com') && segments[0] === 't' && segments[1]) {
      return segments[1];
    }
    const profileId = parsed.searchParams.get('id')?.trim();
    if (profileId) {
      return profileId;
    }
    if (segments[0] && segments[0] !== 'profile.php') {
      return segments[0];
    }
  } catch {
    return null;
  }
  return null;
}

export function buildMessengerWebUrl(facebookUrl: string, text?: string): string {
  const recipient = extractFacebookRecipient(facebookUrl);
  if (!recipient) return facebookUrl;
  const base = `https://www.messenger.com/t/${encodeURIComponent(recipient)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand copy below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

export function getDevicePlatform(): { isIos: boolean; isAndroid: boolean } {
  if (typeof navigator === 'undefined') {
    return { isIos: false, isAndroid: false };
  }
  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(navigator.userAgent);
  return { isIos, isAndroid };
}

export function buildSmsHref(rawPhone: string, message?: string): string {
  const normalizedPhone = normalizePhoneForUri(rawPhone);
  if (!message) {
    return `sms:${normalizedPhone}`;
  }
  const { isIos } = getDevicePlatform();
  return `sms:${normalizedPhone}${isIos ? '&' : '?'}body=${encodeURIComponent(message)}`;
}

export interface MessengerLinkAction {
  href: string;
  webHref: string;
  recipient: string | null;
  isMobileNative: boolean;
  handleClick: () => void;
}

export function buildMessengerAction(
  facebookUrl: string,
  message?: string
): MessengerLinkAction {
  const { isIos, isAndroid } = getDevicePlatform();
  const recipient = extractFacebookRecipient(facebookUrl);
  const webHref = buildMessengerWebUrl(facebookUrl, message);

  let href = webHref;
  if (recipient) {
    const encodedRecipient = encodeURIComponent(recipient);
    if (isIos) {
      href = `fb-messenger://user-thread/${encodedRecipient}`;
    } else if (isAndroid) {
      href = `intent://user/${encodedRecipient}#Intent;scheme=fb-messenger;package=com.facebook.orca;S.browser_fallback_url=${encodeURIComponent(
        webHref
      )};end`;
    }
  }

  const isMobileNative = Boolean(recipient && (isIos || isAndroid));

  const handleClick = () => {
    if (message) {
      void copyTextToClipboard(message);
    }

    if (isIos && recipient) {
      let appSwitched = false;
      const cleanup = () => {
        appSwitched = true;
        window.clearTimeout(fallbackTimer);
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide);
        window.removeEventListener('blur', onHide);
      };
      const onHide = () => {
        cleanup();
      };
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onHide);
      window.addEventListener('blur', onHide);

      const fallbackTimer = window.setTimeout(() => {
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onHide);
        window.removeEventListener('blur', onHide);
        if (!appSwitched && !document.hidden) {
          window.location.href = webHref;
        }
      }, 1500);
    }
  };

  return {
    href,
    webHref,
    recipient,
    isMobileNative,
    handleClick,
  };
}

export function buildGoogleMapsSearchUrl(address: string, label?: string): string {
  const query = label ? `${label}, ${address}` : address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
