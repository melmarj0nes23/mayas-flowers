import { type PagesFunction } from './lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const origin = new URL(context.request.url).origin;
  const body = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /account
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
