import {
  BRANCHES,
  DEFAULT_LANDING_CONTENT,
  OCCASIONS,
  SAMPLE_PRODUCTS,
} from '../data/sampleStorefrontData';
import type {
  BranchInfo,
  LandingContentSettings,
  OccasionCategory,
  Product,
  StorefrontCatalogAdapter,
} from '../types/storefront';

interface CatalogApiResponse {
  branches?: BranchInfo[];
  occasions?: OccasionCategory[];
  products?: Product[];
  landingContent?: LandingContentSettings;
}

export interface CatalogSnapshot {
  branches: BranchInfo[];
  occasions: OccasionCategory[];
  products: Product[];
  landingContent: LandingContentSettings;
  source: 'bootstrap' | 'cache' | 'live' | 'fallback';
}

declare global {
  interface Window {
    __MAYA_INITIAL_CATALOG__?: CatalogApiResponse;
  }
}

const LIVE_CATALOG_CACHE_KEY = 'mayas_live_catalog_v2';

let inFlightCatalogRequest: Promise<CatalogApiResponse | null> | null = null;

function normalizeLivePayload(
  raw: CatalogApiResponse | null | undefined
): Omit<CatalogSnapshot, 'source'> | null {
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.products) || !Array.isArray(raw.occasions)) {
    return null;
  }

  const branches =
    Array.isArray(raw.branches) && raw.branches.length > 0
      ? raw.branches
      : BRANCHES;

  const occasions =
    raw.occasions.length > 0 ? raw.occasions : OCCASIONS;

  const rawLanding = raw.landingContent;
  const landingContent: LandingContentSettings = {
    hero: {
      ...DEFAULT_LANDING_CONTENT.hero,
      ...(rawLanding?.hero ?? {}),
    },
    ourCraft: {
      ...DEFAULT_LANDING_CONTENT.ourCraft,
      ...(rawLanding?.ourCraft ?? {}),
    },
    occasionCovers: {
      ...DEFAULT_LANDING_CONTENT.occasionCovers,
      ...(rawLanding?.occasionCovers ?? {}),
    },
  };

  return {
    branches,
    occasions,
    products: raw.products,
    landingContent,
  };
}

function persistLiveCatalogCache(data: Omit<CatalogSnapshot, 'source'>): void {
  try {
    window.localStorage.setItem(LIVE_CATALOG_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

/**
 * Synchronously resolves an already-live storefront catalog snapshot before first paint:
 * 1) Server-injected D1 bootstrap (`window.__MAYA_INITIAL_CATALOG__`) on Cloudflare Pages
 * 2) Previously fetched live D1 snapshot from localStorage (stale-while-revalidate)
 * Never returns hardcoded mock products so live pages never flash placeholder data.
 */
export function readInitialCatalogSnapshot(): CatalogSnapshot | null {
  if (typeof window === 'undefined') return null;

  if (window.__MAYA_INITIAL_CATALOG__) {
    const bootstrapped = normalizeLivePayload(window.__MAYA_INITIAL_CATALOG__);
    if (bootstrapped) {
      persistLiveCatalogCache(bootstrapped);
      return { ...bootstrapped, source: 'bootstrap' };
    }
  }

  try {
    const raw = window.localStorage.getItem(LIVE_CATALOG_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CatalogApiResponse;
      const cached = normalizeLivePayload(parsed);
      if (cached) {
        return { ...cached, source: 'cache' };
      }
    }
  } catch {
    // Ignore malformed cache
  }

  return null;
}

function fetchLiveCatalog(): Promise<CatalogApiResponse | null> {
  if (inFlightCatalogRequest) return inFlightCatalogRequest;

  inFlightCatalogRequest = (async () => {
    try {
      const response = await fetch('/api/catalog', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) return null;
      const contentType = response.headers.get('Content-Type') ?? '';
      if (!contentType.toLowerCase().includes('application/json')) return null;
      return (await response.json()) as CatalogApiResponse;
    } catch {
      return null;
    } finally {
      inFlightCatalogRequest = null;
    }
  })();

  return inFlightCatalogRequest;
}

/**
 * Loads the live catalog from `/api/catalog` (Cloudflare D1 + R2) and caches it.
 * Falls back to local sample data ONLY when `/api/catalog` is unreachable
 * (e.g., local Vite preview without Cloudflare Pages Functions).
 */
export async function loadCatalogSnapshot(): Promise<CatalogSnapshot> {
  const live = await fetchLiveCatalog();
  const normalized = normalizeLivePayload(live);
  if (normalized) {
    persistLiveCatalogCache(normalized);
    return { ...normalized, source: 'live' };
  }

  return {
    branches: BRANCHES,
    occasions: OCCASIONS,
    products: SAMPLE_PRODUCTS,
    landingContent: DEFAULT_LANDING_CONTENT,
    source: 'fallback',
  };
}

/**
 * Storefront catalog adapter backed by Cloudflare D1 (/api/catalog) and Cloudflare R2 media,
 * with automatic fallback to Phase 1 sample data when Functions/D1 are offline.
 */
export const sampleCatalogAdapter: StorefrontCatalogAdapter = {
  async getBranches() {
    return (await loadCatalogSnapshot()).branches;
  },
  async getOccasions() {
    return (await loadCatalogSnapshot()).occasions;
  },
  async getProducts() {
    return (await loadCatalogSnapshot()).products;
  },
  async getLandingContent() {
    return (await loadCatalogSnapshot()).landingContent;
  },
};
