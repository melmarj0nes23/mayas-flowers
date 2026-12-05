import type { MouseEvent } from 'react';
import type { AdminSection } from '../types/admin';
import type { OccasionSlug, StorefrontRoute } from '../types/storefront';

/**
 * PROJECT STANDARD — CLEAN URL ROUTING REGISTRY
 * Every page generated for Maya's Flower Shop must be registered here with its own
 * clean URL path (e.g. '/', '/shop', '/occasions', '/about', '/contact', '/admin', '/admin/orders').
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
  'sign-in': {
    id: 'sign-in',
    path: '/sign-in',
    title: "Sign In — Maya's Flower Shop",
  },
  'sign-up': {
    id: 'sign-up',
    path: '/sign-up',
    title: "Create Account — Maya's Flower Shop",
  },
  account: {
    id: 'account',
    path: '/account',
    title: "My Account — Maya's Flower Shop",
  },
  admin: {
    id: 'admin',
    path: '/admin',
    title: "Studio Admin — Maya's Flower Shop",
  },
};

const VALID_OCCASIONS: ReadonlySet<OccasionSlug> = new Set<OccasionSlug>([
  'birthday',
  'anniversary',
  'just-because',
  'sympathy',
]);

const VALID_ADMIN_SECTIONS: ReadonlySet<AdminSection> = new Set<AdminSection>([
  'overview',
  'orders',
  'products',
  'payments',
  'expenses',
  'customers',
  'inquiries',
  'roles',
  'settings',
]);

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
}

export function resolveLocation(
  pathname: string,
  search = ''
): {
  route: StorefrontRoute;
  occasionFilter: OccasionSlug | 'all';
  adminSection: AdminSection;
} {
  const normalized = normalizePathname(pathname).toLowerCase();

  if (normalized === '/' || normalized === '/home') {
    return { route: 'home', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/shop') {
    const params = new URLSearchParams(search);
    const occasionParam = params.get('occasion')?.toLowerCase() as
      | OccasionSlug
      | undefined;
    if (occasionParam && VALID_OCCASIONS.has(occasionParam)) {
      return { route: 'shop', occasionFilter: occasionParam, adminSection: 'overview' };
    }
    return { route: 'shop', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized.startsWith('/shop/')) {
    const slug = normalized.slice('/shop/'.length) as OccasionSlug;
    if (VALID_OCCASIONS.has(slug)) {
      return { route: 'shop', occasionFilter: slug, adminSection: 'overview' };
    }
    return { route: 'shop', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/occasions') {
    return { route: 'occasions', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/about') {
    return { route: 'about', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/contact') {
    return { route: 'contact', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/sign-in' || normalized.startsWith('/sign-in/')) {
    return { route: 'sign-in', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/sign-up' || normalized.startsWith('/sign-up/')) {
    return { route: 'sign-up', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/account' || normalized.startsWith('/account/')) {
    return { route: 'account', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized === '/admin') {
    return { route: 'admin', occasionFilter: 'all', adminSection: 'overview' };
  }

  if (normalized.startsWith('/admin/')) {
    const section = normalized.slice('/admin/'.length) as AdminSection;
    if (VALID_ADMIN_SECTIONS.has(section)) {
      return { route: 'admin', occasionFilter: 'all', adminSection: section };
    }
    return { route: 'admin', occasionFilter: 'all', adminSection: 'overview' };
  }

  return { route: 'home', occasionFilter: 'all', adminSection: 'overview' };
}

export function buildRoutePath(
  route: StorefrontRoute,
  occasionFilter: OccasionSlug | 'all' = 'all',
  adminSection: AdminSection = 'overview'
): string {
  if (route === 'shop' && occasionFilter !== 'all') {
    return `/shop/${occasionFilter}`;
  }
  if (route === 'admin') {
    return adminSection === 'overview' ? '/admin' : `/admin/${adminSection}`;
  }
  return ROUTE_REGISTRY[route].path;
}

export function getRouteDocumentTitle(
  route: StorefrontRoute,
  occasionFilter: OccasionSlug | 'all' = 'all',
  adminSection: AdminSection = 'overview'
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
  if (route === 'admin') {
    const adminLabels: Record<AdminSection, string> = {
      overview: 'Overview',
      orders: 'Orders',
      products: 'Products',
      payments: 'Payments',
      expenses: 'Expenses',
      customers: 'Customers',
      inquiries: 'Inquiries',
      roles: 'Team & Roles',
      settings: 'Settings',
    };
    return `${adminLabels[adminSection]} · Studio Admin — Maya's Flower Shop`;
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
