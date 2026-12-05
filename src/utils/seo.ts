import type { AdminSection } from '../types/admin';
import type {
  BranchInfo,
  LandingContentSettings,
  OccasionSlug,
  Product,
  StorefrontRoute,
} from '../types/storefront';

const OCCASION_LABELS: Record<OccasionSlug, string> = {
  birthday: 'Birthday',
  anniversary: 'Anniversary',
  wedding: 'Wedding',
  'just-because': 'Just Because',
  sympathy: 'Sympathy',
};

function toAbsoluteBrowserUrl(rawUrl: string): string {
  const origin = window.location.origin;
  if (!rawUrl) return `${origin}/src/assets/images/hero_maya_bouquet_1796464756037.jpg`;
  if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
    return rawUrl;
  }
  const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${origin}${normalized}`;
}

function upsertMeta(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let el = document.head.querySelector(
    `meta[${attrName}="${attrValue}"]`
  ) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMeta(attrName: 'name' | 'property', attrValue: string): void {
  const el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (el) el.remove();
}

function upsertCanonical(href: string): void {
  let link = document.head.querySelector(
    'link[rel="canonical"]'
  ) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(payload: unknown): void {
  let script = document.getElementById('maya-jsonld') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'maya-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function syncClientSeo(params: {
  route: StorefrontRoute;
  occasionFilter: OccasionSlug | 'all';
  adminSection: AdminSection;
  activeProduct: Product | null;
  products: Product[];
  branches: BranchInfo[];
  landingContent: LandingContentSettings;
}): void {
  const origin = window.location.origin;
  const {
    route,
    occasionFilter,
    adminSection,
    activeProduct,
    products,
    branches,
    landingContent,
  } = params;

  const heroAbsoluteImg = toAbsoluteBrowserUrl(landingContent.hero.imageSrc);

  let title = "Maya's Flower Shop — Florist in Calaca & Lemery, Batangas";
  let description =
    "Make Every Moment Bloom. Handcrafted bouquets and floral arrangements for same-day pickup and delivery from Calaca and Lemery, Batangas.";
  let canonicalUrl = `${origin}${window.location.pathname}`;
  let ogType = 'website';
  let ogImage = heroAbsoluteImg;
  let ogImageAlt =
    landingContent.hero.imageAlt ||
    "Maya's Flower Shop seasonal bouquet in Calaca and Lemery, Batangas";
  let robots = 'index, follow, max-image-preview:large';
  let priceAmount: string | null = null;
  const extraSchemas: Record<string, unknown>[] = [];

  if (
    route === 'admin' ||
    route === 'account' ||
    route === 'sign-in' ||
    route === 'sign-up'
  ) {
    robots = 'noindex, nofollow';
  }

  if (activeProduct) {
    canonicalUrl = `${origin}/product/${encodeURIComponent(activeProduct.slug)}`;
    title = `${activeProduct.name} — Maya's Flower Shop · Calaca & Lemery, Batangas`;
    description = `${activeProduct.shortDescription} Crafted at Maya's Flower Shop in Calaca and Lemery, Batangas.`;
    ogType = 'product';
    ogImage = toAbsoluteBrowserUrl(activeProduct.imageSrc);
    ogImageAlt = activeProduct.imageAlt || activeProduct.name;
    if (activeProduct.pricePhp > 0) {
      priceAmount = activeProduct.pricePhp.toFixed(2);
    }

    extraSchemas.push({
      '@type': 'Product',
      name: activeProduct.name,
      description: activeProduct.fullDescription || activeProduct.shortDescription,
      image: [ogImage],
      sku: activeProduct.slug,
      url: canonicalUrl,
      brand: {
        '@type': 'Brand',
        name: "Maya's Flower Shop",
      },
      ...(priceAmount
        ? {
            offers: {
              '@type': 'Offer',
              url: canonicalUrl,
              priceCurrency: 'PHP',
              price: priceAmount,
              availability: 'https://schema.org/InStock',
              areaServed: ['Calaca, Batangas', 'Lemery, Batangas'],
            },
          }
        : {}),
    });
  } else if (route === 'shop') {
    const label =
      occasionFilter !== 'all' ? OCCASION_LABELS[occasionFilter] : null;
    title = label
      ? `${label} Bouquets — Maya's Flower Shop · Calaca & Lemery, Batangas`
      : "Shop Flower Catalog — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description = label
      ? `Browse handcrafted ${label.toLowerCase()} bouquets crafted in Calaca and Lemery, Batangas.`
      : "Browse our floral catalog of roses, peonies, and orchid arrangements available for delivery and pickup in Calaca and Lemery, Batangas.";
    canonicalUrl = label ? `${origin}/shop/${occasionFilter}` : `${origin}/shop`;

    const matching =
      occasionFilter !== 'all'
        ? products.filter((p) => p.occasions.includes(occasionFilter))
        : products;
    const cover = matching[0] ?? products[0];
    if (cover) {
      ogImage = toAbsoluteBrowserUrl(cover.imageSrc);
      ogImageAlt = cover.imageAlt || cover.name;
    }
  } else if (route === 'occasions') {
    title = "Flowers by Occasion — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description =
      "Seasonal bouquets curated for birthdays, anniversaries, weddings, everyday gifting, and sympathy in Calaca and Lemery, Batangas.";
    canonicalUrl = `${origin}/occasions`;
  } else if (route === 'about') {
    title = "About Us — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description =
      "Discover the floral craft behind Maya's Flower Shop studios in Calaca and Lemery, Batangas.";
    canonicalUrl = `${origin}/about`;
  } else if (route === 'contact') {
    title = "Visit Calaca & Lemery Studios — Maya's Flower Shop, Batangas";
    description =
      "Visit or message Maya's Flower Shop in Calaca (San Rafael St.) and Lemery (66 General Luna St.), Batangas for bespoke bouquets and same-day orders.";
    canonicalUrl = `${origin}/contact`;
  } else if (route === 'track') {
    title = "Track Your Order — Maya's Flower Shop · Calaca & Lemery, Batangas";
    description =
      "Track the live preparation, studio pickup, or delivery progress of your Maya's Flower Shop order using your receipt number.";
    canonicalUrl = `${origin}/track`;
  } else if (route === 'home') {
    canonicalUrl = `${origin}/`;
    title = `Maya's Flower Shop — ${landingContent.hero.headline.replace(/\.$/, '')} | Calaca & Lemery, Batangas`;
    description = `${landingContent.hero.subheadline} Crafted fresh daily in Calaca and Lemery, Batangas.`;
  } else if (route === 'admin') {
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
    title = `${adminLabels[adminSection]} · Studio Admin — Maya's Flower Shop`;
  }

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', robots);
  upsertCanonical(canonicalUrl);

  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:url', canonicalUrl);
  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('property', 'og:image:secure_url', ogImage);
  upsertMeta('property', 'og:image:alt', ogImageAlt);

  if (priceAmount) {
    upsertMeta('property', 'product:price:amount', priceAmount);
    upsertMeta('property', 'product:price:currency', 'PHP');
  } else {
    removeMeta('property', 'product:price:amount');
    removeMeta('property', 'product:price:currency');
  }

  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', ogImage);
  upsertMeta('name', 'twitter:image:alt', ogImageAlt);

  const floristSchemas = branches.map((branch) => {
    const isCalaca = branch.id === 'calaca';
    return {
      '@type': 'Florist',
      '@id': `${origin}/#${branch.id}-studio`,
      name: `Maya's Flower Shop — ${branch.name}`,
      url: origin,
      image: heroAbsoluteImg,
      telephone: branch.phone,
      email: branch.email,
      openingHours: branch.hours,
      address: {
        '@type': 'PostalAddress',
        streetAddress: branch.address,
        addressLocality: isCalaca ? 'Calaca' : 'Lemery',
        addressRegion: 'Batangas',
        postalCode: isCalaca ? '4212' : '4209',
        addressCountry: 'PH',
      },
      areaServed: [
        { '@type': 'City', name: 'Calaca, Batangas' },
        { '@type': 'City', name: 'Lemery, Batangas' },
      ],
    };
  });

  upsertJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: "Maya's Flower Shop",
        url: origin,
      },
      ...floristSchemas,
      ...extraSchemas,
    ],
  });
}
