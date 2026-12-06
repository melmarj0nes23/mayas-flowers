export type BranchId = 'calaca' | 'lemery';

export interface BranchInfo {
  id: BranchId;
  name: string;
  cityProvince: string;
  address: string;
  hours: string;
  phone: string;
  email: string;
  facebookUrl: string;
  pickupNote: string;
}

export type OccasionSlug =
  | 'birthday'
  | 'anniversary'
  | 'wedding'
  | 'just-because'
  | 'sympathy';

export interface OccasionCategory {
  id: OccasionSlug;
  title: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  cropClassName: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  pricePhp: number;
  imageSrc: string;
  imageAlt: string;
  occasions: OccasionSlug[];
  stemsNote: string;
  wrappingNote: string;
  dimensionsNote: string;
  availableBranches: BranchId[];
  isBestSeller: boolean;
}

export type BouquetSize = 'Petite' | 'Signature' | 'Grand';

export interface BagItem {
  product: Product;
  quantity: number;
  branchId: BranchId;
  size: BouquetSize;
}

export type StorefrontRoute =
  | 'home'
  | 'shop'
  | 'product'
  | 'occasions'
  | 'about'
  | 'contact'
  | 'track'
  | 'sign-in'
  | 'sign-up'
  | 'account'
  | 'admin';

export type PolicyDocumentType = 'privacy' | 'terms' | 'care';

export interface HeroContent {
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
}

export interface OurCraftContent {
  eyebrow: string;
  headline: string;
  description: string;
  ctaLabel: string;
  imageSrc: string;
  imageAlt: string;
}

export interface OccasionCoverContent {
  imageSrc: string;
  imageAlt: string;
}

export type OccasionCoversMap = Record<OccasionSlug, OccasionCoverContent>;

export interface LandingContentSettings {
  hero: HeroContent;
  ourCraft: OurCraftContent;
  occasionCovers: OccasionCoversMap;
}

/**
 * Contract for future Phase 2+ Cloudflare Pages Functions + D1 + R2 integration.
 * Components consume data through this abstraction so swapping sample data for
 * live D1 queries and R2 asset URLs requires zero UI rewrites.
 */
export interface StorefrontCatalogAdapter {
  getBranches: () => Promise<BranchInfo[]>;
  getOccasions: () => Promise<OccasionCategory[]>;
  getProducts: () => Promise<Product[]>;
  getLandingContent: () => Promise<LandingContentSettings>;
}
