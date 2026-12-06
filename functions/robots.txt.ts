import { type PagesFunction } from './lib/cloudflare';

export const onRequestGet: PagesFunction = async (context) => {
  const reqUrl = new URL(context.request.url);
  const origin =
    reqUrl.hostname.toLowerCase() === 'www.mayas-flowers.cc'
      ? 'https://mayas-flowers.cc'
      : reqUrl.origin;
  const body = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /account
Disallow: /sign-in
Disallow: /sign-up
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
