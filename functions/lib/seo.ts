import {
  BRANCHES,
  DEFAULT_LANDING_CONTENT,
  SAMPLE_PRODUCTS,
} from '../../src/data/sampleStorefrontData';
import type { D1Database } from './cloudflare';
import { sanitizePublicImageUrl } from './cloudflare';
import {
  buildLandingContentFromMap,
  LANDING_SETTING_KEYS,
} from './landingContent';
import type { DbBranchRow, DbProductRow } from './mappers';

const OCCASION_LABELS: Record<string, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  wedding: 'Wedding',
  'just-because': 'Just Because',
  sympathy: 'Sympathy',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function resolveAbsoluteAssetUrl(
  rawUrl: string | null | undefined,
  origin: string,
  fallbackPath: string
): string {
  const safe = sanitizePublicImageUrl(rawUrl) ?? fallbackPath;
  if (safe.startsWith('http://') || safe.startsWith('https://')) {
    return safe;
  }
  const normalizedPath = safe.startsWith('/') ? safe : `/${safe}`;
  return `${origin}${normalizedPath}`;
}

function normalizeSlugInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

interface BranchSchemaSummary {
  id: string;
  name: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  facebookUrl: string;
}

function buildFloristSchemas(
  branches: BranchSchemaSummary[],
  origin: string,
  heroImageUrl: string
): Record<string, unknown>[] {
  const sourceBranches =
    branches.length > 0
      ? branches
      : BRANCHES.map((b) => ({
          id: b.id,
          name: b.name,
          address: b.address,
          phone: b.phone,
          email: b.email,
          hours: b.hours,
          facebookUrl: b.facebookUrl,
        }));

  return sourceBranches.map((branch) => {
    const isCalaca = branch.id === 'calaca';
    return {
      '@type': 'Florist',
      '@id': `${origin}/#${branch.id}-studio`,
      name: `Maya's Flower Shop — ${branch.name}`,
      url: origin,
      image: heroImageUrl,
      telephone: branch.phone,
      email: branch.email,
      description: isCalaca
        ? "Maya's Flower Shop in Calaca, Batangas crafting fresh seasonal hand-tied bouquets for birthdays, anniversaries, and custom floral tributes."
        : "Maya's Flower Shop in Lemery, Batangas crafting fresh floral arrangements with same-day pickup and local Batangas delivery.",
      openingHours: branch.hours,
      sameAs: branch.facebookUrl ? [branch.facebookUrl] : undefined,
      address: {
        '@type': 'PostalAddress',
        streetAddress: branch.address,
        addressLocality: isCalaca ? 'Calaca' : 'Lemery',
        addressRegion: 'Batangas',
        postalCode: isCalaca ? '4212' : '4209',
        addressCountry: 'PH',
      },
      areaServed: [
        { '@type': 'City', name: 'Calaca, Batangas' },
        { '@type': 'City', name: 'Lemery, Batangas' },
      ],
    };
  });
}

export async function renderSeoHeadTags(
  requestUrl: URL,
  db?: D1Database | null
): Promise<string> {
  const origin = requestUrl.origin;
  const pathname = (requestUrl.pathname.replace(/\/+$/, '') || '/').toLowerCase();

  let hero = DEFAULT_LANDING_CONTENT.hero;
  let branches: BranchSchemaSummary[] = [];

  if (db && typeof db.prepare === 'function') {
    try {
      const placeholders = LANDING_SETTING_KEYS.map(() => '?').join(', ');
      const [settingsRes, branchesRes] = await Promise.all([
        db
          .prepare(`SELECT key, value FROM app_settings WHERE key IN (${placeholders})`)
          .bind(...LANDING_SETTING_KEYS)
          .all<{ key: string; value: string }>(),
        db
          .prepare(
            `SELECT id, name, address, hours, phone, email, facebook_url
             FROM branches WHERE is_active = 1 ORDER BY name ASC`
          )
          .all<DbBranchRow>(),
      ]);
      const map = new Map<string, string>();
      for (const row of settingsRes.results ?? []) {
        map.set(row.key, row.value);
      }
      hero = buildLandingContentFromMap(map).hero;
      branches = (branchesRes.results ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        phone: row.phone,
        email: row.email,
        hours: row.hours,
        facebookUrl: row.facebook_url,
      }));
    } catch {
      // Fall back gracefully to defaults if D1 read fails
    }
  }

  const heroAbsoluteImage = resolveAbsoluteAssetUrl(
    hero.imageSrc,
    origin,
    DEFAULT_LANDING_CONTENT.hero.imageSrc
  );

  let title = "Maya's Flower Shop — Florist in Calaca & Lemery, Batangas";
  let description =
    "Make Every Moment Bloom. Handcrafted bouquets and floral arrangements for same-day pickup and delivery from Calaca and Lemery, Batangas.";
  let canonicalUrl = `${origin}${pathname === '/' ? '/' : pathname}`;
  let ogType = 'website';
  let ogImage = heroAbsoluteImage;
  let ogImageAlt = hero.imageAlt || "Maya's Flower Shop seasonal floral arrangement";
  let robots = 'index, follow, max-image-preview:large';
  let priceMetaTags = '';
  const extraSchemas: Record<string, unknown>[] = [];

  if (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/account' ||
    pathname.startsWith('/account/') ||
    pathname === '/sign-in' ||
    pathname.startsWith('/sign-in/') ||
    pathname === '/sign-up' ||
    pathname.startsWith('/sign-up/')
  ) {
    robots = 'noindex, nofollow';
  }

  // Dedicated product listing URL: /product/<slug> or /products/<slug>
  if (pathname.startsWith('/product/') || pathname.startsWith('/products/')) {
    const rawSlug = pathname.startsWith('/products/')
      ? pathname.slice('/products/'.length)
      : pathname.slice('/product/'.length);
    const slug = normalizeSlugInput(decodeURIComponent(rawSlug));

    let matchedProduct: {
      id: string;
      slug: string;
      name: string;
      shortDescription: string;
      fullDescription: string;
      priceCentavos: number;
      imageUrl: string;
      imageAlt: string;
    } | null = null;

    if (slug && db && typeof db.prepare === 'function') {
      try {
        const row = await db
          .prepare(
            `SELECT * FROM products
             WHERE is_active = 1 AND (LOWER(slug) = ? OR LOWER(id) = ?)
             LIMIT 1`
          )
          .bind(slug, slug)
          .first<DbProductRow>();
        if (row) {
          matchedProduct = {
            id: row.id,
            slug: row.slug,
            name: row.name,
            shortDescription: row.short_description,
            fullDescription: row.full_description,
            priceCentavos: row.price_centavos,
            imageUrl: row.image_url,
            imageAlt: row.image_alt,
          };
        }
      } catch {
        // fallback below
      }
    }

    if (!matchedProduct && slug) {
      const sample = SAMPLE_PRODUCTS.find(
        (p) => p.slug.toLowerCase() === slug || p.id.toLowerCase() === slug
      );
      if (sample) {
        matchedProduct = {
          id: sample.id,
          slug: sample.slug,
          name: sample.name,
          shortDescription: sample.shortDescription,
          fullDescription: sample.fullDescription,
          priceCentavos: Math.round(sample.pricePhp * 100),
          imageUrl: sample.imageSrc,
          imageAlt: sample.imageAlt,
        };
      }
    }

    if (matchedProduct) {
      canonicalUrl = `${origin}/product/${encodeURIComponent(matchedProduct.slug)}`;
      ogType = 'product';
      title = `${matchedProduct.name} — Maya's Flower Shop · Calaca & Lemery, Batangas`;
      description = `${matchedProduct.shortDescription} Available for pickup or Batangas delivery from our Calaca and Lemery studios.`;
      ogImage = resolveAbsoluteAssetUrl(
        matchedProduct.imageUrl,
        origin,
        heroAbsoluteImage
      );
      ogImageAlt = matchedProduct.imageAlt || matchedProduct.name;

      const pricePhp =
        matchedProduct.priceCentavos > 0
          ? (matchedProduct.priceCentavos / 100).toFixed(2)
          : null;

      if (pricePhp) {
        priceMetaTags = `
    <meta property="product:price:amount" content="${escapeHtml(pricePhp)}" />
    <meta property="product:price:currency" content="PHP" />`;
      }

      extraSchemas.push({
        '@type': 'Product',
        name: matchedProduct.name,
        description: matchedProduct.fullDescription || matchedProduct.shortDescription,
        image: [ogImage],
        sku: matchedProduct.slug,
        url: canonicalUrl,
        brand: {
          '@type': 'Brand',
          name: "Maya's Flower Shop",
        },
        ...(pricePhp
          ? {
              offers: {
                '@type': 'Offer',
                url: canonicalUrl,
                priceCurrency: 'PHP',
                price: pricePhp,
                availability: 'https://schema.org/InStock',
                areaServed: ['Calaca, Batangas', 'Lemery, Batangas'],
              },
            }
          : {}),
      });
      extraSchemas.push({
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: `${origin}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Shop Flowers',
            item: `${origin}/shop`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: matchedProduct.name,
            item: canonicalUrl,
          },
        ],
      });
    }
  } else if (pathname === '/shop' || pathname.startsWith('/shop/')) {
    const occasionParam = pathname.startsWith('/shop/')
      ? pathname.slice('/shop/'.length)
      : requestUrl.searchParams.get('occasion')?.toLowerCase() ?? '';
    const occasionLabel = OCCASION_LABELS[occasionParam];

    title = occasionLabel
      ? `${occasionLabel} Bouquets — Maya's Flower Shop · Calaca & Lemery, Batangas`
      : "Shop Flower Catalog — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description = occasionLabel
      ? `Browse handcrafted ${occasionLabel.toLowerCase()} bouquets and floral arrangements crafted in Calaca and Lemery, Batangas.`
      : "Browse our full floral catalog of roses, peonies, and orchid arrangements available for delivery and pickup in Calaca and Lemery, Batangas.";
    canonicalUrl = occasionLabel
      ? `${origin}/shop/${encodeURIComponent(occasionParam)}`
      : `${origin}/shop`;

    if (db && typeof db.prepare === 'function') {
      try {
        const productsRes = await db
          .prepare(
            `SELECT slug, name, image_url, image_alt, occasions_json
             FROM products WHERE is_active = 1
             ORDER BY is_best_seller DESC, created_at ASC LIMIT 24`
          )
          .all<{
            slug: string;
            name: string;
            image_url: string;
            image_alt: string;
            occasions_json: string;
          }>();
        const rows = productsRes.results ?? [];
        const filtered = occasionLabel
          ? rows.filter((r) => {
              try {
                const parsed = JSON.parse(r.occasions_json) as unknown;
                return Array.isArray(parsed) && parsed.includes(occasionParam);
              } catch {
                return false;
              }
            })
          : rows;
        const cover = filtered[0] ?? rows[0];
        if (cover) {
          ogImage = resolveAbsoluteAssetUrl(
            cover.image_url,
            origin,
            heroAbsoluteImage
          );
          ogImageAlt = cover.image_alt || cover.name;
        }
        if (filtered.length > 0) {
          extraSchemas.push({
            '@type': 'CollectionPage',
            name: title,
            description,
            url: canonicalUrl,
            mainEntity: {
              '@type': 'ItemList',
              itemListElement: filtered.slice(0, 12).map((item, idx) => ({
                '@type': 'ListItem',
                position: idx + 1,
                url: `${origin}/product/${encodeURIComponent(item.slug)}`,
                name: item.name,
              })),
            },
          });
        }
      } catch {
        // fallback cleanly
      }
    }
  } else if (pathname === '/occasions') {
    title = "Flowers by Occasion — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description =
      "Seasonal bouquets curated for birthdays, anniversaries, weddings, everyday gifting, and sympathy in Calaca and Lemery, Batangas.";
  } else if (pathname === '/about') {
    title = "About Us — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description =
      "Discover the floral craft behind Maya's Flower Shop studios in Calaca and Lemery, Batangas.";
  } else if (pathname === '/contact') {
    title = "Visit Calaca & Lemery Studios — Maya's Flower Shop, Batangas";
    description =
      "Visit or message Maya's Flower Shop in Calaca (San Rafael St.) and Lemery (66 General Luna St.), Batangas for custom bouquets and same-day orders.";
  } else if (pathname === '/') {
    title = `Maya's Flower Shop — ${hero.headline.replace(/\.$/, '')} | Calaca & Lemery, Batangas`;
    description = `${hero.subheadline} Crafted fresh daily in Calaca and Lemery, Batangas.`;
  }

  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: "Maya's Flower Shop",
        url: origin,
      },
      ...buildFloristSchemas(branches, origin, heroAbsoluteImage),
      ...extraSchemas,
    ],
  };

  return `<meta name="maya-seo-boundary" content="start" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="keywords" content="Maya's Flower Shop, flower shop Calaca Batangas, flower shop Lemery Batangas, florist Calaca, florist Lemery, Batangas flower delivery, seasonal bouquets Batangas" />
    <meta name="robots" content="${robots}" />
    <meta name="geo.region" content="PH-BTG" />
    <meta name="geo.placename" content="Calaca, Batangas; Lemery, Batangas" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta property="og:type" content="${ogType}" />
    <meta property="og:site_name" content="Maya's Flower Shop" />
    <meta property="og:locale" content="en_PH" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}" />
    <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />${priceMetaTags}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />
    <script id="maya-jsonld" type="application/ld+json">${serializeJsonLd(schemaGraph)}</script>
    <meta name="maya-seo-boundary" content="end" />`;
}

export function injectSeoIntoHtml(html: string, seoHeadMarkup: string): string {
  const startPattern = /<meta\s+name=["']maya-seo-boundary["']\s+content=["']start["']\s*\/?>/i;
  const endPattern = /<meta\s+name=["']maya-seo-boundary["']\s+content=["']end["']\s*\/?>/i;
  const startMatch = startPattern.exec(html);
  const endMatch = endPattern.exec(html);

  if (
    startMatch &&
    endMatch &&
    endMatch.index > startMatch.index
  ) {
    const before = html.slice(0, startMatch.index);
    const after = html.slice(endMatch.index + endMatch[0].length);
    return `${before}${seoHeadMarkup}${after}`;
  }
  return html;
}
