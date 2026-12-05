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

let inFlightCatalogRequest: Promise<CatalogApiResponse | null> | null = null;

function fetchLiveCatalog(): Promise<CatalogApiResponse | null> {
  if (inFlightCatalogRequest) return inFlightCatalogRequest;

  inFlightCatalogRequest = (async () => {
    try {
      const response = await fetch('/api/catalog', {
        headers: { Accept: 'application/json' },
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
 * Storefront catalog adapter backed by Cloudflare D1 (/api/catalog) and Cloudflare R2 media,
 * with automatic fallback to Phase 1 sample data when Functions/D1 are offline.
 */
export const sampleCatalogAdapter: StorefrontCatalogAdapter = {
  async getBranches() {
    const live = await fetchLiveCatalog();
    if (live?.branches && live.branches.length > 0) {
      return live.branches;
    }
    return BRANCHES;
  },
  async getOccasions() {
    const live = await fetchLiveCatalog();
    if (live?.occasions && live.occasions.length > 0) {
      return live.occasions;
    }
    return OCCASIONS;
  },
  async getProducts() {
    const live = await fetchLiveCatalog();
    if (live?.products && live.products.length > 0) {
      return live.products;
    }
    return SAMPLE_PRODUCTS;
  },
  async getLandingContent() {
    const live = await fetchLiveCatalog();
    if (live?.landingContent?.hero && live?.landingContent?.ourCraft) {
      return live.landingContent;
    }
    return DEFAULT_LANDING_CONTENT;
  },
};
