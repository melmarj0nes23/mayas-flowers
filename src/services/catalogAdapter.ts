import { BRANCHES, OCCASIONS, SAMPLE_PRODUCTS } from '../data/sampleStorefrontData';
import type { StorefrontCatalogAdapter } from '../types/storefront';

/**
 * Phase 1 sample data adapter.
 * Future phases can replace this implementation with Cloudflare Pages Functions
 * fetching from Cloudflare D1 and resolving media URLs from Cloudflare R2.
 */
export const sampleCatalogAdapter: StorefrontCatalogAdapter = {
  async getBranches() {
    return BRANCHES;
  },
  async getOccasions() {
    return OCCASIONS;
  },
  async getProducts() {
    return SAMPLE_PRODUCTS;
  },
};
