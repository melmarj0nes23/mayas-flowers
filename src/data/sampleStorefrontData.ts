import type {
  BranchInfo,
  LandingContentSettings,
  OccasionCategory,
  Product,
} from '../types/storefront';

/**
 * PHASE 1 SAMPLE DATA ONLY
 * Clearly separated from future Cloudflare D1 / Cloudflare R2 database integrations.
 */

export const HERO_MEDIA = {
  imageSrc: '/src/assets/images/hero_maya_bouquet_1796464756037.jpg',
  imageAlt:
    "Luxury hand-tied bouquet of blush roses, creamy ivory garden roses, ranunculus, and sage eucalyptus from Maya's Flower Shop",
} as const;

export const BRAND_STORY_MEDIA = {
  imageSrc: '/src/assets/images/story_floral_atelier_1796464758006.jpg',
  imageAlt:
    "Florist carefully arranging cream garden roses and blush peonies on a sunlit linen studio worktable at Maya's Flower Shop",
} as const;

export const DEFAULT_LANDING_CONTENT: LandingContentSettings = {
  hero: {
    eyebrow: 'FLOWERS FOR EVERY MOMENT',
    headline: 'Make Every Moment Bloom.',
    subheadline: "Thoughtfully arranged flowers for life's most beautiful moments.",
    ctaLabel: 'SHOP OUR COLLECTION',
    imageSrc: HERO_MEDIA.imageSrc,
    imageAlt: HERO_MEDIA.imageAlt,
  },
  ourCraft: {
    eyebrow: 'Our Craft',
    headline: 'A Little More Meaning in Every Bloom.',
    description: 'Every bouquet is thoughtfully prepared to make someone feel special.',
    ctaLabel: 'About Us',
    imageSrc: BRAND_STORY_MEDIA.imageSrc,
    imageAlt: BRAND_STORY_MEDIA.imageAlt,
  },
  occasionCovers: {
    birthday: {
      imageSrc: '/src/assets/images/product_garden_dreams_1796464757406.jpg',
      imageAlt:
        'Soft peach garden roses, cream ranunculus, and chamomile arranged for birthdays',
    },
    anniversary: {
      imageSrc: '/src/assets/images/product_blush_romance_1796464756152.jpg',
      imageAlt:
        'Blush peonies, dahlias, and spray roses curated for anniversaries',
    },
    wedding: {
      imageSrc: '/src/assets/images/product_maya_classic_1796464755430.jpg',
      imageAlt:
        'Bridal hand-tied bouquet of blush and ivory garden roses finished in silk ribbon for weddings',
    },
    'just-because': {
      imageSrc: '/src/assets/images/hero_maya_bouquet_1796464756037.jpg',
      imageAlt:
        'Blush and cream garden roses with sage eucalyptus for everyday gifting',
    },
    sympathy: {
      imageSrc: '/src/assets/images/product_pure_elegance_1796464757027.jpg',
      imageAlt:
        'White phalaenopsis orchids and ivory roses for sympathy tributes',
    },
  },
};

export const BRANCHES: BranchInfo[] = [
  {
    id: 'calaca',
    name: 'Calaca, Batangas',
    cityProvince: 'Calaca, Batangas',
    address: 'San Rafael St., Poblacion 3, Calaca, Batangas City, Philippines, 4212',
    hours: 'Monday – Sunday, 8:00 AM – 7:00 PM',
    phone: '0952 407 2418',
    email: 'flowershopmaya@gmail.com',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61596202048450',
    pickupNote: 'Same-day studio pickup and local Batangas courier preparation.',
  },
  {
    id: 'lemery',
    name: 'Lemery, Batangas',
    cityProvince: 'Lemery, Batangas',
    address: '66 General Luna St, Lemery, 4209 Batangas',
    hours: 'Monday – Sunday, 8:00 AM – 7:00 PM',
    phone: '0917 821 3659',
    email: 'flowershopmaya@gmail.com',
    facebookUrl: 'https://www.facebook.com/profile.php?id=61570833030065',
    pickupNote: 'Same-day studio pickup and coastal Batangas delivery dispatch.',
  },
];

export const OCCASIONS: OccasionCategory[] = [
  {
    id: 'birthday',
    title: 'Birthday',
    subtitle: 'Sunlit seasonal stems crafted to mark another year.',
    imageSrc: '/src/assets/images/product_garden_dreams_1796464757406.jpg',
    imageAlt: 'Soft peach garden roses, cream ranunculus, and chamomile arranged for birthdays',
    cropClassName: 'object-[56%_36%] scale-[1.48] group-hover:scale-[1.54]',
  },
  {
    id: 'anniversary',
    title: 'Anniversary',
    subtitle: 'Romantic garden roses and blush peonies in silk ribbon.',
    imageSrc: '/src/assets/images/product_blush_romance_1796464756152.jpg',
    imageAlt: 'Blush peonies, dahlias, and spray roses curated for anniversaries',
    cropClassName: 'object-[46%_44%] scale-[1.48] group-hover:scale-[1.54]',
  },
  {
    id: 'wedding',
    title: 'Wedding',
    subtitle: 'Bridal bouquets, entourage florals, and timeless ceremony blooms.',
    imageSrc: '/src/assets/images/product_maya_classic_1796464755430.jpg',
    imageAlt:
      'Bridal hand-tied bouquet of blush and ivory garden roses finished in silk ribbon for weddings',
    cropClassName: 'object-[50%_38%] scale-[1.36] group-hover:scale-[1.42]',
  },
  {
    id: 'just-because',
    title: 'Just Because',
    subtitle: 'Thoughtful everyday bouquets to brighten quiet mornings.',
    imageSrc: '/src/assets/images/hero_maya_bouquet_1796464756037.jpg',
    imageAlt: 'Blush and cream garden roses with sage eucalyptus for everyday gifting',
    cropClassName: 'object-[75%_44%] scale-[1.32] group-hover:scale-[1.38]',
  },
  {
    id: 'sympathy',
    title: 'Sympathy',
    subtitle: 'Serene white orchids and ivory blooms for quiet grace.',
    imageSrc: '/src/assets/images/product_pure_elegance_1796464757027.jpg',
    imageAlt: 'White phalaenopsis orchids and ivory roses for sympathy tributes',
    cropClassName: 'object-[42%_40%] scale-[1.45] group-hover:scale-[1.51]',
  },
];

export const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'maya-classic',
    slug: 'the-maya-classic',
    name: 'The Maya Classic',
    shortDescription: 'Blush and ivory garden roses wrapped in cotton paper with silk ribbon.',
    fullDescription:
      'Our signature atelier hand-tied bouquet pairing velvety blush roses with fragrant ivory garden roses and silver-dollar eucalyptus, finished in archival cream cotton paper and an espresso silk ribbon.',
    pricePhp: 2850,
    imageSrc: '/src/assets/images/product_maya_classic_1796464755430.jpg',
    imageAlt: 'The Maya Classic bouquet of blush pink and ivory roses tied with an espresso ribbon',
    occasions: ['birthday', 'anniversary', 'just-because'],
    stemsNote: 'Blush roses, ivory garden roses, astilbe, and eucalyptus.',
    wrappingNote: 'Warm cream cotton paper with hand-frayed espresso silk ribbon.',
    dimensionsNote: 'Approx. 38 cm height · 32 cm diameter',
    availableBranches: ['calaca', 'lemery'],
    isBestSeller: true,
  },
  {
    id: 'pure-elegance',
    slug: 'pure-elegance',
    name: 'Pure Elegance',
    shortDescription: 'Cascading white phalaenopsis orchids and ivory roses in matte ceramic.',
    fullDescription:
      'An architectural study in white and soft olive. Cascading phalaenopsis orchid stems meet luminous ivory garden roses and delicate sweet pea inside a keepsake matte stone vessel.',
    pricePhp: 3650,
    imageSrc: '/src/assets/images/product_pure_elegance_1796464757027.jpg',
    imageAlt: 'Pure Elegance white orchids and ivory garden roses in a matte beige ceramic vase',
    occasions: ['sympathy', 'anniversary', 'wedding'],
    stemsNote: 'White phalaenopsis orchids, ivory garden roses, sweet pea, olive branches.',
    wrappingNote: 'Presented in a reusable warm beige matte ceramic vessel.',
    dimensionsNote: 'Approx. 44 cm height · 40 cm span',
    availableBranches: ['calaca', 'lemery'],
    isBestSeller: true,
  },
  {
    id: 'blush-romance',
    slug: 'blush-romance',
    name: 'Blush Romance',
    shortDescription: 'Dusty blush peonies, cream dahlias, and spray roses in woven linen.',
    fullDescription:
      'Generously layered for milestone celebrations and quiet declarations alike. Lush blush peonies and sculptural cream dahlias are softened by silvery sage foliage and muted blush silk.',
    pricePhp: 3400,
    imageSrc: '/src/assets/images/product_blush_romance_1796464756152.jpg',
    imageAlt: 'Blush Romance bouquet with blush peonies, cream dahlias, and spray roses',
    occasions: ['anniversary', 'birthday', 'wedding'],
    stemsNote: 'Blush peonies, cream dahlias, pink spray roses, lamb’s ear, eucalyptus.',
    wrappingNote: 'Textured beige linen wrap finished with muted blush silk ribbon.',
    dimensionsNote: 'Approx. 40 cm height · 36 cm diameter',
    availableBranches: ['calaca', 'lemery'],
    isBestSeller: true,
  },
  {
    id: 'garden-dreams',
    slug: 'garden-dreams',
    name: 'Garden Dreams',
    shortDescription: 'Airy cream ranunculus, champagne lisianthus, and chamomile in fluted glass.',
    fullDescription:
      'Inspired by early morning harvests, this meadow-toned arrangement pairs ruffled cream ranunculus and apricot-blush garden roses with wild chamomile sprigs in a fluted glass vase.',
    pricePhp: 2950,
    imageSrc: '/src/assets/images/product_garden_dreams_1796464757406.jpg',
    imageAlt: 'Garden Dreams arrangement of cream ranunculus and peach roses in fluted glass vase',
    occasions: ['birthday', 'just-because'],
    stemsNote: 'Cream ranunculus, peach garden roses, lisianthus, chamomile, trailing greens.',
    wrappingNote: 'Arranged in a clear fluted glass vase ready for display.',
    dimensionsNote: 'Approx. 36 cm height · 30 cm diameter',
    availableBranches: ['calaca', 'lemery'],
    isBestSeller: true,
  },
];

export function formatPhp(amount: number): string {
  return `₱${amount.toLocaleString('en-PH')}`;
}

export function formatProductPrice(pricePhp: number): string {
  return pricePhp > 0 ? formatPhp(pricePhp) : 'Inquire Now';
}

