import {
  DEFAULT_LANDING_CONTENT,
  SAMPLE_PRODUCTS,
} from '../src/data/sampleStorefrontData';
import { ensureD1Schema } from './lib/bootstrapSchema';
import { type PagesFunction } from './lib/cloudflare';
import {
  buildLandingContentFromMap,
  LANDING_SETTING_KEYS,
} from './lib/landingContent';
import { resolveAbsoluteAssetUrl } from './lib/seo';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const onRequestGet: PagesFunction = async (context) => {
  const reqUrl = new URL(context.request.url);
  const origin =
    reqUrl.hostname.toLowerCase() === 'www.mayas-flowers.cc'
      ? 'https://mayas-flowers.cc'
      : reqUrl.origin;
  const db = context.env.DB;

  let heroImg = resolveAbsoluteAssetUrl(
    DEFAULT_LANDING_CONTENT.hero.imageSrc,
    origin,
    DEFAULT_LANDING_CONTENT.hero.imageSrc
  );

  let productEntries: Array<{
    slug: string;
    name: string;
    imageUrl: string;
    lastmod?: string;
  }> = SAMPLE_PRODUCTS.map((p) => ({
    slug: p.slug,
    name: p.name,
    imageUrl: resolveAbsoluteAssetUrl(p.imageSrc, origin, heroImg),
  }));

  if (db && typeof db.prepare === 'function') {
    try {
      await ensureD1Schema(db);
      const placeholders = LANDING_SETTING_KEYS.map(() => '?').join(', ');
      const [settingsRes, productsRes] = await Promise.all([
        db
          .prepare(`SELECT key, value FROM app_settings WHERE key IN (${placeholders})`)
          .bind(...LANDING_SETTING_KEYS)
          .all<{ key: string; value: string }>(),
        db
          .prepare(
            `SELECT slug, name, image_url, updated_at
             FROM products
             WHERE is_active = 1
             ORDER BY is_best_seller DESC, created_at ASC`
          )
          .all<{
            slug: string;
            name: string;
            image_url: string;
            updated_at: string;
          }>(),
      ]);

      const settingsMap = new Map<string, string>();
      for (const row of settingsRes.results ?? []) {
        settingsMap.set(row.key, row.value);
      }
      heroImg = resolveAbsoluteAssetUrl(
        buildLandingContentFromMap(settingsMap).hero.imageSrc,
        origin,
        DEFAULT_LANDING_CONTENT.hero.imageSrc
      );

      if ((productsRes.results ?? []).length > 0) {
        productEntries = (productsRes.results ?? []).map((row) => ({
          slug: row.slug,
          name: row.name,
          imageUrl: resolveAbsoluteAssetUrl(row.image_url, origin, heroImg),
          lastmod: row.updated_at ? row.updated_at.slice(0, 10) : undefined,
        }));
      }
    } catch {
      // Fallback cleanly to sample products
    }
  }

  const staticPages = [
    { path: '/', changefreq: 'daily', priority: '1.0', image: heroImg, caption: "Maya's Flower Shop — Florist in Calaca & Lemery, Batangas" },
    { path: '/shop', changefreq: 'daily', priority: '0.9' },
    { path: '/shop/celebrations', changefreq: 'weekly', priority: '0.8' },
    { path: '/shop/wedding', changefreq: 'weekly', priority: '0.8' },
    { path: '/shop/sympathy', changefreq: 'weekly', priority: '0.8' },
    { path: '/shop/altars', changefreq: 'weekly', priority: '0.8' },
    { path: '/occasions', changefreq: 'weekly', priority: '0.8' },
    { path: '/about', changefreq: 'monthly', priority: '0.7' },
    { path: '/contact', changefreq: 'monthly', priority: '0.8' },
    { path: '/track', changefreq: 'monthly', priority: '0.6' },
    { path: '/privacy-policy', changefreq: 'yearly', priority: '0.4' },
  ];

  const staticXml = staticPages
    .map(
      (page) => `  <url>
    <loc>${escapeXml(`${origin}${page.path}`)}</loc>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>${
      page.image
        ? `
    <image:image>
      <image:loc>${escapeXml(page.image)}</image:loc>
      <image:title>${escapeXml(page.caption || "Maya's Flower Shop")}</image:title>
    </image:image>`
        : ''
    }
  </url>`
    )
    .join('\n');

  const productXml = productEntries
    .map(
      (prod) => `  <url>
    <loc>${escapeXml(`${origin}/product/${encodeURIComponent(prod.slug)}`)}</loc>${
      prod.lastmod ? `\n    <lastmod>${escapeXml(prod.lastmod)}</lastmod>` : ''
    }
    <changefreq>weekly</changefreq>
    <priority>0.85</priority>
    <image:image>
      <image:loc>${escapeXml(prod.imageUrl)}</image:loc>
      <image:title>${escapeXml(`${prod.name} — Maya's Flower Shop (Calaca & Lemery, Batangas)`)}</image:title>
      <image:caption>${escapeXml(`Handcrafted ${prod.name} floral arrangement available in Calaca and Lemery, Batangas.`)}</image:caption>
    </image:image>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticXml}
${productXml}
</urlset>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=900',
    },
  });
};
