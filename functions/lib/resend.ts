import type { Env } from './cloudflare';

const RESEND_API_URL = 'https://api.resend.com/emails';
export const RESEND_FROM_ADDRESS = "Maya's Flower Shop <maya@mayas-flowers.cc>";
export const RESEND_REPLY_TO_ADDRESS = 'maya@mayas-flowers.cc';
const STUDIO_NOTIFICATION_INBOX = 'maya@mayas-flowers.cc';
const STUDIO_FALLBACK_EMAIL = 'flowershopmaya@gmail.com';
const STOREFRONT_BASE_URL = 'https://mayas-flowers.cc';

export interface EmailBranchDetails {
  id: 'calaca' | 'lemery';
  name: string;
  address: string;
  hours: string;
  phone: string;
  email: string;
}

export interface EmailInquiryItem {
  name: string;
  quantity: number;
  linePhp: number;
}

export interface InquiryEmailPayload {
  inquiryId: string;
  branch: EmailBranchDetails;
  customerName: string;
  customerEmail: string;
  phone: string | null;
  occasion: string | null;
  preferredDate: string | null;
  customerNotes: string;
  items: EmailInquiryItem[];
}

export interface ResendSendResult {
  ok: boolean;
  skipped?: boolean;
  id?: string;
  error?: string;
}

export const DEFAULT_EMAIL_BRANCHES: Record<'calaca' | 'lemery', EmailBranchDetails> = {
  calaca: {
    id: 'calaca',
    name: 'Calaca, Batangas',
    address: 'San Rafael St., Poblacion 3, Calaca, Batangas City, Philippines, 4212',
    hours: 'Monday – Sunday, 8:00 AM – 7:00 PM',
    phone: '0952 407 2418',
    email: STUDIO_FALLBACK_EMAIL,
  },
  lemery: {
    id: 'lemery',
    name: 'Lemery, Batangas',
    address: '66 General Luna St, Lemery, 4209 Batangas',
    hours: 'Monday – Sunday, 8:00 AM – 7:00 PM',
    phone: '0917 821 3659',
    email: STUDIO_FALLBACK_EMAIL,
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeMultilineHtml(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br />');
}

function sanitizeHeaderLine(value: string, maxLength = 180): string {
  return value.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLength);
}

function formatPhpDisplay(pesos: number): string {
  return `₱${pesos.toLocaleString('en-PH', {
    minimumFractionDigits: Number.isInteger(pesos) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

function buildSubtotalLabel(items: EmailInquiryItem[]): string {
  const subtotal = items.reduce((sum, item) => sum + item.linePhp, 0);
  const hasCustomQuote = items.some((item) => item.linePhp <= 0);
  if (subtotal <= 0) {
    return items.length > 0 ? 'Inquire Now' : formatPhpDisplay(0);
  }
  return hasCustomQuote
    ? `${formatPhpDisplay(subtotal)} + Custom Quote`
    : formatPhpDisplay(subtotal);
}

function renderEditorialEmailShell(params: {
  eyebrow: string;
  headline: string;
  bodyHtml: string;
  footerHtml: string;
}): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(params.headline)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F7F4EF;color:#493D36;font-family:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F7F4EF;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#FFFFFF;border:1px solid #E9DED3;">
            <tr>
              <td style="padding:36px 32px 28px 32px;border-bottom:1px solid #E9DED3;">
                <p style="margin:0 0 12px 0;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#777C68;">
                  ${escapeHtml(params.eyebrow)}
                </p>
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:32px;line-height:1.18;font-weight:400;color:#493D36;">
                  ${escapeHtml(params.headline)}
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 32px 32px 32px;font-size:15px;line-height:1.7;color:#493D36;">
                ${params.bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:22px 32px;background-color:#F7F4EF;border-top:1px solid #E9DED3;font-size:12px;line-height:1.65;color:#6A5E56;">
                ${params.footerHtml}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendResendEmail(
  env: Env,
  payload: {
    to: string | string[];
    subject: string;
    html: string;
    text: string;
    replyTo?: string;
    from?: string;
  }
): Promise<ResendSendResult> {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, skipped: true };
  }

  const recipients = Array.isArray(payload.to) ? payload.to : [payload.to];
  const cleanRecipients = Array.from(
    new Set(
      recipients
        .map((addr) => addr.trim().toLowerCase())
        .filter((addr) => addr.length > 3 && addr.includes('@'))
    )
  );

  if (cleanRecipients.length === 0) {
    return { ok: false, error: 'No valid recipient email address provided.' };
  }

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: payload.from ?? RESEND_FROM_ADDRESS,
        to: cleanRecipients,
        reply_to: payload.replyTo ?? RESEND_REPLY_TO_ADDRESS,
        subject: sanitizeHeaderLine(payload.subject),
        html: payload.html,
        text: payload.text,
      }),
    });

    const rawText = await response.text();
    let parsed: { id?: string; message?: string; error?: { message?: string } } | null = null;
    try {
      parsed = JSON.parse(rawText) as {
        id?: string;
        message?: string;
        error?: { message?: string };
      };
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        error:
          parsed?.message ??
          parsed?.error?.message ??
          `Resend HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      id: parsed?.id,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending email.',
    };
  }
}

export async function sendWelcomeEmail(
  env: Env,
  params: {
    to: string;
    fullName: string;
  }
): Promise<ResendSendResult> {
  const firstName =
    params.fullName.trim().split(/\s+/)[0]?.slice(0, 60) || 'Friend';

  const bodyHtml = `
    <p style="margin:0 0 18px 0;">
      Thank you for creating an account with Maya&rsquo;s Flower Shop. We are delighted to have you as part of our studio community in Calaca and Lemery, Batangas.
    </p>
    <p style="margin:0 0 12px 0;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#777C68;">
      With Your Account, You Can
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;border-top:1px solid #E9DED3;">
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E9DED3;font-size:14px;line-height:1.6;">
          <strong style="color:#493D36;">Save your curated floral bag</strong> across your devices so your selections are always ready.
        </td>
      </tr>
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E9DED3;font-size:14px;line-height:1.6;">
          <strong style="color:#493D36;">Track your studio inquiries and bespoke requests</strong> in one place from your profile.
        </td>
      </tr>
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E9DED3;font-size:14px;line-height:1.6;">
          <strong style="color:#493D36;">Reach our florists directly</strong> for same-day studio pickup or local Batangas delivery.
        </td>
      </tr>
    </table>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px 0;">
      <tr>
        <td style="background-color:#493D36;">
          <a href="${STOREFRONT_BASE_URL}/shop" style="display:inline-block;padding:14px 28px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#F7F4EF;text-decoration:none;font-weight:500;">
            Explore Our Collection
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:0;color:#493D36;">
      Warmly,<br />
      <strong>Maya&rsquo;s Flower Shop</strong>
    </p>
  `;

  const footerHtml = `
    <p style="margin:0 0 6px 0;font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#777C68;">
      Our Batangas Studios &middot; Mon &ndash; Sun, 8:00 AM &ndash; 7:00 PM
    </p>
    <p style="margin:0 0 4px 0;">
      <strong style="color:#493D36;">Calaca, Batangas</strong> &mdash; San Rafael St., Poblacion 3 &middot; 0952 407 2418
    </p>
    <p style="margin:0;">
      <strong style="color:#493D36;">Lemery, Batangas</strong> &mdash; 66 General Luna St &middot; 0917 821 3659
    </p>
  `;

  const html = renderEditorialEmailShell({
    eyebrow: "Maya's Flower Shop · Batangas Floral Atelier",
    headline: `Welcome to Maya's, ${firstName}.`,
    bodyHtml,
    footerHtml,
  });

  const text = [
    `Welcome to Maya's, ${firstName}.`,
    '',
    "Thank you for creating an account with Maya's Flower Shop. We are delighted to have you as part of our studio community in Calaca and Lemery, Batangas.",
    '',
    'With your account, you can:',
    '- Save your curated floral bag across your devices so your selections are always ready.',
    '- Track your studio inquiries and bespoke requests in one place from your profile.',
    '- Reach our florists directly for same-day studio pickup or local Batangas delivery.',
    '',
    `Explore our collection: ${STOREFRONT_BASE_URL}/shop`,
    '',
    'Our Batangas Studios (Mon – Sun, 8:00 AM – 7:00 PM)',
    '- Calaca, Batangas — San Rafael St., Poblacion 3 · 0952 407 2418',
    '- Lemery, Batangas — 66 General Luna St · 0917 821 3659',
    '',
    'Warmly,',
    "Maya's Flower Shop",
  ].join('\n');

  return sendResendEmail(env, {
    to: params.to,
    subject: "Welcome to Maya's Flower Shop",
    html,
    text,
    replyTo: RESEND_REPLY_TO_ADDRESS,
  });
}

function renderInquiryItemsHtml(items: EmailInquiryItem[]): string {
  if (items.length === 0) return '';
  const subtotalLabel = buildSubtotalLabel(items);
  const rows = items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #E9DED3;font-size:14px;color:#493D36;">
          ${item.quantity} &times; ${escapeHtml(item.name)}
        </td>
        <td align="right" style="padding:8px 0;border-bottom:1px solid #E9DED3;font-size:14px;color:#6A5E56;white-space:nowrap;">
          ${item.linePhp > 0 ? escapeHtml(formatPhpDisplay(item.linePhp)) : 'Inquire Now'}
        </td>
      </tr>`
    )
    .join('');

  return `
    <div style="margin:0 0 22px 0;padding:18px 20px;background-color:#F7F4EF;border:1px solid #E9DED3;">
      <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#777C68;">
        Selected Arrangements
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${rows}
        <tr>
          <td style="padding:10px 0 0 0;font-size:13px;font-weight:600;color:#493D36;">
            Estimated Subtotal
          </td>
          <td align="right" style="padding:10px 0 0 0;font-size:14px;font-weight:600;color:#493D36;white-space:nowrap;">
            ${escapeHtml(subtotalLabel)}
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderInquiryDetailsHtml(details: InquiryEmailPayload, includeEmail: boolean): string {
  const rows: Array<{ label: string; value: string; multiline?: boolean }> = [
    { label: 'Studio Branch', value: details.branch.name },
  ];
  if (includeEmail) {
    rows.push({ label: 'Client Name', value: details.customerName });
    rows.push({ label: 'Client Email', value: details.customerEmail });
  }
  if (details.occasion) {
    rows.push({ label: 'Occasion', value: details.occasion });
  }
  if (details.preferredDate) {
    rows.push({ label: 'Preferred Date', value: details.preferredDate });
  }
  if (details.phone) {
    rows.push({ label: 'Mobile Number', value: details.phone });
  }
  if (details.customerNotes) {
    rows.push({ label: 'Notes', value: details.customerNotes, multiline: true });
  }

  return `
    <p style="margin:0 0 10px 0;font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#777C68;">
      ${includeEmail ? 'Client & Inquiry Details' : 'Your Inquiry Details'}
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;border-top:1px solid #E9DED3;">
      ${rows
        .map(
          (row) => `
        <tr>
          <td valign="top" style="padding:10px 12px 10px 0;border-bottom:1px solid #E9DED3;width:36%;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#777C68;">
            ${escapeHtml(row.label)}
          </td>
          <td valign="top" style="padding:10px 0;border-bottom:1px solid #E9DED3;font-size:14px;color:#493D36;line-height:1.55;">
            ${row.multiline ? escapeMultilineHtml(row.value) : escapeHtml(row.value)}
          </td>
        </tr>`
        )
        .join('')}
    </table>
  `;
}

export async function sendInquiryConfirmationEmail(
  env: Env,
  details: InquiryEmailPayload
): Promise<ResendSendResult> {
  const refId = details.inquiryId.slice(0, 8).toUpperCase();

  const bodyHtml = `
    <p style="margin:0 0 20px 0;">
      We have received your floral inquiry for our <strong>${escapeHtml(details.branch.name)}</strong> studio (Reference <strong>#${escapeHtml(refId)}</strong>). Our florists are reviewing your request and will get back to you shortly to confirm stem availability, delivery, or studio pickup details.
    </p>
    ${renderInquiryItemsHtml(details.items)}
    ${renderInquiryDetailsHtml(details, false)}
    <p style="margin:0 0 22px 0;font-size:14px;color:#493D36;">
      Need an urgent arrangement or same-day update? You can reply directly to this email or call our <strong>${escapeHtml(details.branch.name)}</strong> studio at <strong>${escapeHtml(details.branch.phone)}</strong>.
    </p>
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background-color:#493D36;">
          <a href="${STOREFRONT_BASE_URL}" style="display:inline-block;padding:14px 28px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#F7F4EF;text-decoration:none;font-weight:500;">
            Visit Maya&rsquo;s Flower Shop
          </a>
        </td>
      </tr>
    </table>
  `;

  const footerHtml = `
    <p style="margin:0 0 4px 0;">
      <strong style="color:#493D36;">${escapeHtml(details.branch.name)} Studio</strong>
    </p>
    <p style="margin:0;">
      ${escapeHtml(details.branch.address)} &middot; ${escapeHtml(details.branch.hours)}
    </p>
  `;

  const html = renderEditorialEmailShell({
    eyebrow: `Inquiry Received · ${details.branch.name}`,
    headline: `Thank You for Reaching Out, ${details.customerName}.`,
    bodyHtml,
    footerHtml,
  });

  const textLines: string[] = [
    `Thank You for Reaching Out, ${details.customerName}.`,
    '',
    `We have received your floral inquiry for our ${details.branch.name} studio (Reference #${refId}). Our florists are reviewing your request and will get back to you shortly to confirm stem availability, delivery, or studio pickup details.`,
  ];

  if (details.items.length > 0) {
    textLines.push('', 'Selected Arrangements:');
    details.items.forEach((item) => {
      textLines.push(
        `- ${item.quantity} x ${item.name} — ${
          item.linePhp > 0 ? formatPhpDisplay(item.linePhp) : 'Inquire Now'
        }`
      );
    });
    textLines.push(`Estimated Subtotal: ${buildSubtotalLabel(details.items)}`);
  }

  textLines.push('', 'Your Inquiry Details:');
  textLines.push(`Studio Branch: ${details.branch.name}`);
  if (details.occasion) textLines.push(`Occasion: ${details.occasion}`);
  if (details.preferredDate) textLines.push(`Preferred Date: ${details.preferredDate}`);
  if (details.phone) textLines.push(`Mobile Number: ${details.phone}`);
  if (details.customerNotes) textLines.push(`Notes: ${details.customerNotes}`);

  textLines.push(
    '',
    `Need an urgent arrangement or same-day update? Reply directly to this email or call our ${details.branch.name} studio at ${details.branch.phone}.`,
    '',
    `${details.branch.name} Studio`,
    `${details.branch.address} · ${details.branch.hours}`
  );

  return sendResendEmail(env, {
    to: details.customerEmail,
    subject: `We've Received Your Inquiry — Maya's Flower Shop (Ref #${refId})`,
    html,
    text: textLines.join('\n'),
    replyTo: RESEND_REPLY_TO_ADDRESS,
  });
}

export async function sendStudioInquiryNotificationEmail(
  env: Env,
  details: InquiryEmailPayload
): Promise<ResendSendResult> {
  const refId = details.inquiryId.slice(0, 8).toUpperCase();
  const studioRecipients = Array.from(
    new Set(
      [STUDIO_NOTIFICATION_INBOX, details.branch.email, STUDIO_FALLBACK_EMAIL]
        .map((addr) => addr.trim().toLowerCase())
        .filter((addr) => addr.length > 3 && addr.includes('@'))
    )
  );

  const bodyHtml = `
    <p style="margin:0 0 20px 0;">
      A new storefront inquiry (Reference <strong>#${escapeHtml(refId)}</strong>) was just submitted for the <strong>${escapeHtml(details.branch.name)}</strong> studio. Reply directly to this email to respond straight to <strong>${escapeHtml(details.customerName)}</strong>.
    </p>
    ${renderInquiryItemsHtml(details.items)}
    ${renderInquiryDetailsHtml(details, true)}
    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background-color:#493D36;">
          <a href="${STOREFRONT_BASE_URL}/admin" style="display:inline-block;padding:14px 28px;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#F7F4EF;text-decoration:none;font-weight:500;">
            Open Studio Admin
          </a>
        </td>
      </tr>
    </table>
  `;

  const footerHtml = `
    <p style="margin:0;">
      Automated studio alert from <strong style="color:#493D36;">Maya&rsquo;s Flower Shop</strong> &middot; Branch: ${escapeHtml(details.branch.name)}
    </p>
  `;

  const html = renderEditorialEmailShell({
    eyebrow: `New Studio Inquiry · ${details.branch.name} · Ref #${refId}`,
    headline: `New Inquiry from ${details.customerName}`,
    bodyHtml,
    footerHtml,
  });

  const textLines: string[] = [
    `New Storefront Inquiry (Ref #${refId}) — ${details.branch.name}`,
    '',
    `Client: ${details.customerName}`,
    `Email: ${details.customerEmail}`,
  ];
  if (details.phone) textLines.push(`Mobile: ${details.phone}`);
  if (details.occasion) textLines.push(`Occasion: ${details.occasion}`);
  if (details.preferredDate) textLines.push(`Preferred Date: ${details.preferredDate}`);
  if (details.customerNotes) textLines.push(`Notes: ${details.customerNotes}`);

  if (details.items.length > 0) {
    textLines.push('', 'Selected Arrangements:');
    details.items.forEach((item) => {
      textLines.push(
        `- ${item.quantity} x ${item.name} — ${
          item.linePhp > 0 ? formatPhpDisplay(item.linePhp) : 'Inquire Now'
        }`
      );
    });
    textLines.push(`Estimated Subtotal: ${buildSubtotalLabel(details.items)}`);
  }

  textLines.push('', `View in Admin: ${STOREFRONT_BASE_URL}/admin`);

  return sendResendEmail(env, {
    to: studioRecipients,
    subject: `New Inquiry · ${details.branch.name} — ${details.customerName} (Ref #${refId})`,
    html,
    text: textLines.join('\n'),
    replyTo: details.customerEmail,
  });
}
