import { ensureD1Schema } from './lib/bootstrapSchema';
import {
  injectInitialCatalogIntoHtml,
  loadPublicCatalog,
} from './lib/catalog';
import { jsonError, type PagesFunction } from './lib/cloudflare';
import { injectSeoIntoHtml, renderSeoHeadTags } from './lib/seo';

const STATIC_EXT_PATTERN = /\.(?:js|mjs|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|json|xml|txt|map)$/i;

export const onRequest: PagesFunction = async (context) => {
  if (context.request.method === 'OPTIONS') {
    const origin = context.request.headers.get('Origin');
    const requestOrigin = new URL(context.request.url).origin;
    if (origin && origin !== requestOrigin) {
      return jsonError('Cross-origin preflight denied.', 403, 'FORBIDDEN');
    }
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        Vary: 'Origin',
      },
    });
  }

  try {
    const requestUrl = new URL(context.request.url);
    if (requestUrl.hostname.toLowerCase() === 'www.mayas-flowers.cc') {
      const targetUrl = new URL(requestUrl.toString());
      targetUrl.hostname = 'mayas-flowers.cc';
      targetUrl.protocol = 'https:';
      const redirectStatus =
        context.request.method === 'GET' || context.request.method === 'HEAD'
          ? 301
          : 308;
      return new Response(null, {
        status: redirectStatus,
        headers: {
          Location: targetUrl.toString(),
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    if (
      requestUrl.pathname === '/favicon.ico' &&
      (context.request.method === 'GET' || context.request.method === 'HEAD')
    ) {
      return new Response(null, {
        status: 301,
        headers: {
          Location: '/assets/maya-logo.png',
          'Cache-Control': 'public, max-age=604800',
        },
      });
    }

    const isApiRequest = requestUrl.pathname.startsWith('/api/');

    if (
      isApiRequest &&
      context.env.DB &&
      typeof context.env.DB.prepare === 'function'
    ) {
      await ensureD1Schema(context.env.DB);
    }

    const response = await context.next();
    const headers = new Headers(response.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    headers.set('X-Frame-Options', 'SAMEORIGIN');

    const contentType = headers.get('Content-Type') ?? '';
    const shouldInjectSeo =
      context.request.method === 'GET' &&
      !isApiRequest &&
      !STATIC_EXT_PATTERN.test(requestUrl.pathname) &&
      contentType.toLowerCase().includes('text/html');

    if (shouldInjectSeo) {
      const hasDb = Boolean(
        context.env.DB && typeof context.env.DB.prepare === 'function'
      );
      if (hasDb && context.env.DB) {
        await ensureD1Schema(context.env.DB);
      }

      const normalizedPath = requestUrl.pathname.toLowerCase();
      const shouldBootstrapCatalog =
        hasDb &&
        normalizedPath !== '/admin' &&
        !normalizedPath.startsWith('/admin/');

      const [html, seoHeadMarkup, initialCatalog] = await Promise.all([
        response.text(),
        renderSeoHeadTags(requestUrl, context.env.DB),
        shouldBootstrapCatalog && context.env.DB
          ? loadPublicCatalog(context.env.DB).catch(() => null)
          : Promise.resolve(null),
      ]);

      let updatedHtml = injectSeoIntoHtml(html, seoHeadMarkup);
      if (initialCatalog) {
        updatedHtml = injectInitialCatalogIntoHtml(updatedHtml, initialCatalog);
      }
      headers.delete('Content-Length');
      return new Response(updatedHtml, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'Unexpected server error.';
    if (context.request.url.includes('/api/')) {
      return jsonError(message, 500, 'INTERNAL_ERROR');
    }
    return new Response('Internal Server Error', { status: 500 });
  }
};
