import type { MouseEvent } from 'react';
import type { OccasionSlug, StorefrontRoute } from '../types/storefront';

/**
 * PROJECT STANDARD — CLEAN URL ROUTING REGISTRY
 * Every page generated for Maya's Flower Shop must be registered here with its own
 * clean URL path (e.g. '/', '/shop', '/occasions', '/about', '/contact').
 * Hash-based navigation (#route) is prohibited for page routing.
 */
export interface RouteDefinition {
  id: StorefrontRoute;
  path: string;
  title: string;
}

export const ROUTE_REGISTRY: Record<StorefrontRoute, RouteDefinition> = {
  home: {
    id: 'home',
    path: '/',
    title: "Maya's Flower Shop — Make Every Moment Bloom",
  },
  shop: {
    id: 'shop',
    path: '/shop',
    title: "Shop Flowers — Maya's Flower Shop",
  },
  occasions: {
    id: 'occasions',
    path: '/occasions',
    title: "Occasions — Maya's Flower Shop",
  },
  about: {
    id: 'about',
    path: '/about',
    title: "About Us — Maya's Flower Shop",
  },
  contact: {
    id: 'contact',
    path: '/contact',
    title: "Contact — Maya's Flower Shop",
  },
};

const VALID_OCCASIONS: ReadonlySet<OccasionSlug> = new Set<OccasionSlug>([
  'birthday',
  'anniversary',
  'just-because',
  'sympathy',
]);

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function resolveLocation(
  pathname: string,
  search = ''
): { route: StorefrontRoute; occasionFilter: OccasionSlug | 'all' } {
  const normalized = normalizePathname(pathname).toLowerCase();

  if (normalized === '/' || normalized === '/home') {
    return { route: 'home', occasionFilter: 'all' };
  }

  if (normalized === '/shop') {
    const params = new URLSearchParams(search);
    const occasionParam = params.get('occasion')?.toLowerCase() as
      | OccasionSlug
      | undefined;
    if (occasionParam && VALID_OCCASIONS.has(occasionParam)) {
      return { route: 'shop', occasionFilter: occasionParam };
    }
    return { route: 'shop', occasionFilter: 'all' };
  }

  if (normalized.startsWith('/shop/')) {
    const slug = normalized.slice('/shop/'.length) as OccasionSlug;
    if (VALID_OCCASIONS.has(slug)) {
      return { route: 'shop', occasionFilter: slug };
    }
    return { route: 'shop', occasionFilter: 'all' };
  }

  if (normalized === '/occasions') {
    return { route: 'occasions', occasionFilter: 'all' };
  }

  if (normalized === '/about') {
    return { route: 'about', occasionFilter: 'all' };
  }

  if (normalized === '/contact') {
    return { route: 'contact', occasionFilter: 'all' };
  }

  return { route: 'home', occasionFilter: 'all' };
}

export function buildRoutePath(
  route: StorefrontRoute,
  occasionFilter: OccasionSlug | 'all' = 'all'
): string {
  if (route === 'shop' && occasionFilter !== 'all') {
    return `/shop/${occasionFilter}`;
  }
  return ROUTE_REGISTRY[route].path;
}

export function getRouteDocumentTitle(
  route: StorefrontRoute,
  occasionFilter: OccasionSlug | 'all' = 'all'
): string {
  if (route === 'shop' && occasionFilter !== 'all') {
    const labelMap: Record<OccasionSlug, string> = {
      birthday: 'Birthday',
      anniversary: 'Anniversary',
      'just-because': 'Just Because',
      sympathy: 'Sympathy',
    };
    return `${labelMap[occasionFilter]} Flowers — Maya's Flower Shop`;
  }
  return ROUTE_REGISTRY[route].title;
}

export function shouldInterceptNavClick(
  event: MouseEvent<HTMLAnchorElement>
): boolean {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  );
}
