import type { MouseEvent } from 'react';
import type { AdminSection } from '../types/admin';
import type { OccasionSlug, StorefrontRoute } from '../types/storefront';
import {
  normalizeOccasionSlug,
  OCCASION_LABELS,
} from '../utils/momentCategories';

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
    title: "Shop Flowers — Maya's Flower Shop · Calaca & Lemery, Batangas",
  },
  product: {
    id: 'product',
    path: '/product',
    title: "Floral Arrangement — Maya's Flower Shop · Batangas",
  },
  occasions: {
    id: 'occasions',
    path: '/occasions',
    title: "Shop by the Moment — Maya's Flower Shop · Calaca & Lemery, Batangas",
  },
  about: {
    id: 'about',
    path: '/about',
    title: "About Us — Maya's Flower Shop · Calaca & Lemery, Batangas",
  },
  contact: {
    id: 'contact',
    path: '/contact',
    title: "Visit Calaca & Lemery Studios — Maya's Flower Shop, Batangas",
  },
  track: {
    id: 'track',
    path: '/track',
    title: "Track Your Order — Maya's Flower Shop · Calaca & Lemery, Batangas",
  },
  privacy: {
    id: 'privacy',
    path: '/privacy-policy',
    title: "Privacy Policy — Maya's Flower Shop · Calaca & Lemery, Batangas",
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

export function normalizeProductSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function resolveLocation(
  pathname: string,
  search = ''
): {
  route: StorefrontRoute;
  occasionFilter: OccasionSlug | 'all';
  productSlug: string | null;
  adminSection: AdminSection;
} {
  const normalized = normalizePathname(pathname).toLowerCase();

  if (normalized === '/' || normalized === '/home') {
    return {
      route: 'home',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/shop') {
    const params = new URLSearchParams(search);
    const occasionParam = normalizeOccasionSlug(params.get('occasion'));
    if (occasionParam) {
      return {
        route: 'shop',
        occasionFilter: occasionParam,
        productSlug: null,
        adminSection: 'overview',
      };
    }
    return {
      route: 'shop',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized.startsWith('/shop/')) {
    const slug = normalizeOccasionSlug(normalized.slice('/shop/'.length));
    if (slug) {
      return {
        route: 'shop',
        occasionFilter: slug,
        productSlug: null,
        adminSection: 'overview',
      };
    }
    return {
      route: 'shop',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (
    normalized.startsWith('/product/') ||
    normalized.startsWith('/products/')
  ) {
    const rawSlug = normalized.startsWith('/products/')
      ? normalized.slice('/products/'.length)
      : normalized.slice('/product/'.length);
    const productSlug = normalizeProductSlug(decodeURIComponent(rawSlug));
    if (productSlug) {
      return {
        route: 'product',
        occasionFilter: 'all',
        productSlug,
        adminSection: 'overview',
      };
    }
    return {
      route: 'shop',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/occasions' || normalized === '/moments') {
    return {
      route: 'occasions',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/about') {
    return {
      route: 'about',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/contact') {
    return {
      route: 'contact',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/track' || normalized.startsWith('/track/')) {
    return {
      route: 'track',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/privacy-policy' || normalized === '/privacy') {
    return {
      route: 'privacy',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/sign-in' || normalized.startsWith('/sign-in/')) {
    return {
      route: 'sign-in',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/sign-up' || normalized.startsWith('/sign-up/')) {
    return {
      route: 'sign-up',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/account' || normalized.startsWith('/account/')) {
    return {
      route: 'account',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized === '/admin') {
    return {
      route: 'admin',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  if (normalized.startsWith('/admin/')) {
    const section = normalized.slice('/admin/'.length) as AdminSection;
    if (VALID_ADMIN_SECTIONS.has(section)) {
      return {
        route: 'admin',
        occasionFilter: 'all',
        productSlug: null,
        adminSection: section,
      };
    }
    return {
      route: 'admin',
      occasionFilter: 'all',
      productSlug: null,
      adminSection: 'overview',
    };
  }

  return {
    route: 'home',
    occasionFilter: 'all',
    productSlug: null,
    adminSection: 'overview',
  };
}

export function buildRoutePath(
  route: StorefrontRoute,
  occasionFilter: OccasionSlug | 'all' = 'all',
  adminSection: AdminSection = 'overview',
  productSlug: string | null = null
): string {
  if (route === 'product' && productSlug) {
    return `/product/${encodeURIComponent(productSlug)}`;
  }
  if (route === 'product') {
    return '/shop';
  }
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
  adminSection: AdminSection = 'overview',
  productName?: string | null
): string {
  if (route === 'product' && productName) {
    return `${productName} — Maya's Flower Shop · Calaca & Lemery, Batangas`;
  }
  if (route === 'shop' && occasionFilter !== 'all') {
    return `${OCCASION_LABELS[occasionFilter]} Flowers — Maya's Flower Shop · Calaca & Lemery, Batangas`;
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
