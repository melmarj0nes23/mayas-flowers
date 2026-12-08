import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAppAuth } from './auth/ClerkAuthContext';
import { AccountDrawer } from './components/AccountDrawer';
import { AtelierGuideSection } from './components/AtelierGuideSection';
import { BagDrawer } from './components/BagDrawer';
import { BestSellersSection } from './components/BestSellersSection';
import { BrandStorySection } from './components/BrandStorySection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OccasionsSection } from './components/OccasionsSection';
import { PolicyModal } from './components/PolicyModal';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { ProductDetailPageView } from './components/ProductDetailPageView';
import { StudioConciergeWidget } from './components/StudioConciergeWidget';
import {
  AboutUsView,
  ContactView,
  OccasionsPageView,
  ShopCollectionView,
} from './components/SubPages';
import {
  ClerkAuthPageView,
  CustomerAccountView,
} from './components/ClerkAuthViews';
import { TrackOrderPage } from './components/TrackOrderPage';
import { BRANCHES } from './data/sampleStorefrontData';
import {
  buildRoutePath,
  resolveLocation,
} from './routing/routes';
import {
  loadCatalogSnapshot,
  readInitialCatalogSnapshot,
} from './services/catalogAdapter';
import { syncClientSeo } from './utils/seo';
import { OCCASION_LABELS } from './utils/momentCategories';
import type { AdminSection } from './types/admin';
import type {
  BagItem,
  BranchId,
  BranchInfo,
  LandingContentSettings,
  OccasionCategory,
  OccasionSlug,
  PolicyDocumentType,
  Product,
  StorefrontRoute,
} from './types/storefront';

const AdminDashboard = lazy(() =>
  import('./admin/AdminDashboard').then((module) => ({
    default: module.AdminDashboard,
  }))
);

const STORAGE_BAG_KEY = 'mayas_bag_v1';
const STORAGE_BRANCH_KEY = 'mayas_branch_v1';

interface StoredBagSnapshotItem {
  productId: string;
  quantity: number;
  branchId: BranchId;
}

function readStoredBranch(): BranchId {
  try {
    const raw = window.localStorage.getItem(STORAGE_BRANCH_KEY);
    if (raw === 'calaca' || raw === 'lemery') return raw;
  } catch {
    // ignore storage errors
  }
  return 'calaca';
}

function readStoredBagSnapshot(): StoredBagSnapshotItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_BAG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const byProductId = new Map<string, StoredBagSnapshotItem>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const productId = typeof rec.productId === 'string' ? rec.productId : '';
      const quantity =
        typeof rec.quantity === 'number' && Number.isFinite(rec.quantity)
          ? Math.min(99, Math.max(1, Math.trunc(rec.quantity)))
          : 0;
      const branchId = (rec.branchId === 'lemery' ? 'lemery' : 'calaca') as BranchId;
      if (!productId || quantity <= 0) continue;
      const existing = byProductId.get(productId);
      byProductId.set(productId, {
        productId,
        quantity: existing ? Math.min(99, existing.quantity + quantity) : quantity,
        branchId,
      });
    }
    return Array.from(byProductId.values());
  } catch {
    return [];
  }
}

function toBagSnapshot(items: BagItem[]): StoredBagSnapshotItem[] {
  return items.map((item) => ({
    productId: item.product.id,
    quantity: item.quantity,
    branchId: item.branchId,
  }));
}

function hydrateBagFromSnapshots(
  snapshots: StoredBagSnapshotItem[],
  catalogProducts: Product[]
): BagItem[] {
  const byId = new Map(catalogProducts.map((p) => [p.id, p]));
  const resultMap = new Map<string, BagItem>();
  for (const snap of snapshots) {
    const product = byId.get(snap.productId);
    if (product) {
      const existing = resultMap.get(product.id);
      resultMap.set(product.id, {
        product,
        quantity: existing
          ? Math.min(99, existing.quantity + snap.quantity)
          : snap.quantity,
        branchId: snap.branchId,
      });
    }
  }
  return Array.from(resultMap.values());
}

function writeStoredBagSnapshot(items: BagItem[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_BAG_KEY,
      JSON.stringify(toBagSnapshot(items))
    );
  } catch {
    // ignore storage errors
  }
}

function resetScrollToTop(): void {
  const html = document.documentElement;
  const prevScrollBehavior = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollTo(0, 0);
  html.scrollTop = 0;
  document.body.scrollTop = 0;
  requestAnimationFrame(() => {
    html.style.scrollBehavior = prevScrollBehavior;
  });
}

export default function App() {
  const { isLoaded, isSignedIn, user, getToken } = useAppAuth();

  const initialLocation = resolveLocation(
    window.location.pathname,
    window.location.search
  );

  const initialCatalogRef = useRef<ReturnType<typeof readInitialCatalogSnapshot> | undefined>(
    undefined
  );
  if (initialCatalogRef.current === undefined) {
    initialCatalogRef.current = readInitialCatalogSnapshot();
  }
  const initialCatalog = initialCatalogRef.current;

  const [branches, setBranches] = useState<BranchInfo[]>(
    initialCatalog?.branches ?? BRANCHES
  );
  const [occasions, setOccasions] = useState<OccasionCategory[]>(
    initialCatalog?.occasions ?? []
  );
  const [products, setProducts] = useState<Product[]>(
    initialCatalog?.products ?? []
  );
  const [landingContent, setLandingContent] =
    useState<LandingContentSettings | null>(
      initialCatalog?.landingContent ?? null
    );
  const [catalogLoaded, setCatalogLoaded] = useState<boolean>(
    Boolean(initialCatalog)
  );

  const [activeRoute, setActiveRoute] = useState<StorefrontRoute>(
    initialLocation.route
  );
  const [adminSection, setAdminSection] = useState<AdminSection>(
    initialLocation.adminSection
  );
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>(() =>
    readStoredBranch()
  );
  const [selectedOccasionFilter, setSelectedOccasionFilter] = useState<
    OccasionSlug | 'all'
  >(initialLocation.occasionFilter);
  const [activeProductSlug, setActiveProductSlug] = useState<string | null>(
    initialLocation.productSlug
  );
  const [trackReceipt, setTrackReceipt] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('receipt')?.trim();
    if (fromQuery) return fromQuery.toUpperCase();
    const match = window.location.pathname.match(/^\/track\/([^/]+)/i);
    return match ? decodeURIComponent(match[1]).trim().toUpperCase() : null;
  });

  const [productReturnOrigin, setProductReturnOrigin] = useState<{
    route: 'home' | 'shop';
    occasion: OccasionSlug | 'all';
  } | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagInitialView, setBagInitialView] = useState<'bag' | 'inquiry'>('bag');
  const [accountOpen, setAccountOpen] = useState(false);
  const [policyDoc, setPolicyDoc] = useState<PolicyDocumentType | null>(null);
  const [bagItems, setBagItems] = useState<BagItem[]>(() =>
    initialCatalog
      ? hydrateBagFromSnapshots(readStoredBagSnapshot(), initialCatalog.products)
      : []
  );
  const [customerPhone, setCustomerPhone] = useState('');
  const [inquiryRefreshKey, setInquiryRefreshKey] = useState(0);
  const [catalogRefreshKey, setCatalogRefreshKey] = useState(0);
  const [shopStickyTabsVisible, setShopStickyTabsVisible] = useState(false);

  const hydratedUserIdRef = useRef<string | null>(null);
  const skipNextRemoteBagSyncRef = useRef(false);
  const branchTouchedByUserRef = useRef(false);
  const bagItemsRef = useRef<BagItem[]>(bagItems);
  bagItemsRef.current = bagItems;

  useEffect(() => {
    // Skip redundant fetch on initial mount when server middleware already embedded live D1 data
    if (catalogRefreshKey === 0 && initialCatalogRef.current?.source === 'bootstrap') {
      return;
    }

    let mounted = true;
    loadCatalogSnapshot().then((snapshot) => {
      if (!mounted) return;
      setBranches(snapshot.branches);
      setOccasions(snapshot.occasions);
      setProducts(snapshot.products);
      setLandingContent(snapshot.landingContent);
      setCatalogLoaded(true);

      // Reconcile any locally stored or in-state bag items against live catalog products
      const currentSnapshots =
        bagItemsRef.current.length > 0
          ? toBagSnapshot(bagItemsRef.current)
          : readStoredBagSnapshot();
      if (currentSnapshots.length > 0) {
        skipNextRemoteBagSyncRef.current = true;
        setBagItems(hydrateBagFromSnapshots(currentSnapshots, snapshot.products));
      }
    });
    return () => {
      mounted = false;
    };
  }, [catalogRefreshKey]);

  // Always persist bag locally once catalog has hydrated so reloads keep the customer's selection
  useEffect(() => {
    if (!catalogLoaded) return;
    writeStoredBagSnapshot(bagItems);
  }, [bagItems, catalogLoaded]);

  // Hydrate & merge customer profile, preferred branch, and saved bag from D1 when signed in
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn || !user?.id) {
      hydratedUserIdRef.current = null;
      setCustomerPhone('');
      return;
    }
    if (!catalogLoaded) return;
    if (hydratedUserIdRef.current === user.id) return;

    hydratedUserIdRef.current = user.id;
    let active = true;

    (async () => {
      try {
        const token = await getToken();
        if (!token || !active) return;

        const res = await fetch('/api/customer/me', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ct = res.headers.get('Content-Type') ?? '';
        if (!res.ok || !ct.toLowerCase().includes('application/json')) return;

        const data = (await res.json()) as {
          customer?: {
            phone?: string | null;
            preferredBranchId?: BranchId | null;
          };
          savedBag?: StoredBagSnapshotItem[];
        };
        if (!active) return;

        if (data.customer?.phone) {
          setCustomerPhone(data.customer.phone);
        }
        if (
          !branchTouchedByUserRef.current &&
          (data.customer?.preferredBranchId === 'calaca' ||
            data.customer?.preferredBranchId === 'lemery')
        ) {
          setSelectedBranchId(data.customer.preferredBranchId);
          try {
            window.localStorage.setItem(
              STORAGE_BRANCH_KEY,
              data.customer.preferredBranchId
            );
          } catch {
            // ignore
          }
        }

        const remoteSnapshots = Array.isArray(data.savedBag) ? data.savedBag : [];
        const localSnapshots = toBagSnapshot(bagItemsRef.current);

        // Merge local guest selections with any remote saved bag items
        const mergedMap = new Map<string, StoredBagSnapshotItem>();
        for (const item of remoteSnapshots) {
          const existing = mergedMap.get(item.productId);
          mergedMap.set(item.productId, {
            productId: item.productId,
            quantity: existing
              ? Math.min(99, existing.quantity + item.quantity)
              : item.quantity,
            branchId: item.branchId,
          });
        }
        for (const item of localSnapshots) {
          const existing = mergedMap.get(item.productId);
          mergedMap.set(item.productId, {
            productId: item.productId,
            quantity: existing
              ? Math.max(existing.quantity, item.quantity)
              : item.quantity,
            branchId: item.branchId,
          });
        }

        const mergedSnapshots = Array.from(mergedMap.values());
        const hydrated = hydrateBagFromSnapshots(mergedSnapshots, products);
        const mergedCleanSnapshots = toBagSnapshot(hydrated);

        const differsFromRemote =
          JSON.stringify(mergedCleanSnapshots) !==
          JSON.stringify(remoteSnapshots);

        skipNextRemoteBagSyncRef.current = !differsFromRemote;
        setBagItems(hydrated);
      } catch {
        // Non-blocking when Pages Functions are offline
      }
    })();

    return () => {
      active = false;
    };
  }, [isLoaded, isSignedIn, user?.id, catalogLoaded, products, getToken]);

  // Sync bag changes back to the user's D1 profile whenever signed in
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !user?.id) return;
    if (hydratedUserIdRef.current !== user.id) return;

    if (skipNextRemoteBagSyncRef.current) {
      skipNextRemoteBagSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        const token = await getToken();
        if (!token) return;
        await fetch('/api/customer/me', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            savedBag: toBagSnapshot(bagItems),
          }),
        });
      } catch {
        // Ignore transient offline sync issues; localStorage retains state
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [bagItems, isLoaded, isSignedIn, user?.id, getToken]);

  const dedicatedProduct =
    activeRoute === 'product' && activeProductSlug
      ? products.find(
          (p) =>
            p.slug.toLowerCase() === activeProductSlug ||
            p.id.toLowerCase() === activeProductSlug
        ) ?? null
      : null;

  useEffect(() => {
    if (!catalogLoaded || !landingContent) return;
    syncClientSeo({
      route: activeRoute,
      occasionFilter: selectedOccasionFilter,
      adminSection,
      activeProduct: dedicatedProduct,
      products,
      branches,
      landingContent,
    });
  }, [
    catalogLoaded,
    activeRoute,
    selectedOccasionFilter,
    adminSection,
    dedicatedProduct,
    products,
    branches,
    landingContent,
  ]);

  useEffect(() => {
    const handlePopState = () => {
      const resolved = resolveLocation(
        window.location.pathname,
        window.location.search
      );
      setActiveRoute(resolved.route);
      setSelectedOccasionFilter(resolved.occasionFilter);
      setActiveProductSlug(resolved.productSlug);
      setAdminSection(resolved.adminSection);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Reset viewport to top immediately on every SPA route or dedicated product change
  // (opening/closing a product preview modal does not change activeRoute or activeProductSlug)
  const isFirstRouteRenderRef = useRef(true);
  useLayoutEffect(() => {
    if (isFirstRouteRenderRef.current) {
      isFirstRouteRenderRef.current = false;
      return;
    }
    resetScrollToTop();
  }, [activeRoute, activeProductSlug]);

  const syncUrlAndNavigate = useCallback(
    (
      route: StorefrontRoute,
      occasion: OccasionSlug | 'all' = 'all',
      section: AdminSection = 'overview',
      productSlug: string | null = null
    ) => {
      const targetPath = buildRoutePath(route, occasion, section, productSlug);
      if (window.location.pathname !== targetPath) {
        window.history.pushState(
          { route, occasion, section, productSlug },
          '',
          targetPath
        );
      }
      setActiveRoute(route);
      setSelectedOccasionFilter(occasion);
      setActiveProductSlug(productSlug);
      setAdminSection(section);
      resetScrollToTop();
    },
    []
  );

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0];

  const totalBagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleSelectBranch = useCallback(
    (branchId: BranchId, persistToProfile = true) => {
      branchTouchedByUserRef.current = true;
      setSelectedBranchId(branchId);
      try {
        window.localStorage.setItem(STORAGE_BRANCH_KEY, branchId);
      } catch {
        // ignore
      }

      if (persistToProfile && isSignedIn) {
        void (async () => {
          try {
            const token = await getToken();
            if (!token) return;
            await fetch('/api/customer/me', {
              method: 'PATCH',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ preferredBranchId: branchId }),
            });
          } catch {
            // non-blocking
          }
        })();
      }
    },
    [isSignedIn, getToken]
  );

  const handleNavigate = (route: StorefrontRoute) => {
    if (route === 'track') {
      setTrackReceipt(null);
    }
    syncUrlAndNavigate(route, 'all');
  };

  const handleTrackReceipt = (receiptNumber: string) => {
    const cleaned = receiptNumber.trim().toUpperCase();
    const targetUrl = cleaned
      ? `/track?receipt=${encodeURIComponent(cleaned)}`
      : '/track';
    window.history.pushState({ route: 'track', receipt: cleaned }, '', targetUrl);
    setTrackReceipt(cleaned || null);
    setActiveRoute('track');
    resetScrollToTop();
  };

  const handleSelectOccasion = (occasion: OccasionSlug) => {
    syncUrlAndNavigate('shop', occasion);
  };

  const handleChangeShopOccasionTab = (occasion: OccasionSlug | 'all') => {
    const targetPath = buildRoutePath('shop', occasion);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ route: 'shop', occasion }, '', targetPath);
    }
    setSelectedOccasionFilter(occasion);
    resetScrollToTop();
  };

  const openBagDrawer = (initialView: 'bag' | 'inquiry' = 'bag') => {
    setBagInitialView(initialView);
    setBagOpen(true);
  };

  const openProductPage = useCallback(
    (product: Product) => {
      if (activeRoute === 'home') {
        setProductReturnOrigin({ route: 'home', occasion: 'all' });
      } else if (activeRoute === 'shop') {
        setProductReturnOrigin({
          route: 'shop',
          occasion: selectedOccasionFilter,
        });
      }
      syncUrlAndNavigate('product', 'all', 'overview', product.slug);
    },
    [activeRoute, selectedOccasionFilter, syncUrlAndNavigate]
  );

  const handleBackFromProduct = useCallback(() => {
    if (productReturnOrigin?.route === 'home') {
      syncUrlAndNavigate('home', 'all');
      return;
    }
    if (productReturnOrigin?.route === 'shop') {
      syncUrlAndNavigate('shop', productReturnOrigin.occasion);
      return;
    }
    syncUrlAndNavigate('shop', 'all');
  }, [productReturnOrigin, syncUrlAndNavigate]);

  const productBackLabel =
    productReturnOrigin?.route === 'home'
      ? 'Back to Home'
      : productReturnOrigin?.route === 'shop' &&
          productReturnOrigin.occasion !== 'all'
        ? `Back to ${OCCASION_LABELS[productReturnOrigin.occasion]}`
        : 'Back to Shop Flowers';

  const addProductToBagState = (product: Product) => {
    setBagItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1, branchId: selectedBranchId }
            : item
        );
      }
      return [...prev, { product, quantity: 1, branchId: selectedBranchId }];
    });
  };

  const handleAddToBag = (product: Product) => {
    addProductToBagState(product);
    openBagDrawer('bag');
  };

  const handleDirectInquire = (product: Product) => {
    setBagItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev;
      }
      return [...prev, { product, quantity: 1, branchId: selectedBranchId }];
    });
    openBagDrawer('inquiry');
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveBagItem = (productId: string) => {
    setBagItems((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 16);

  const relatedProductsForDedicated = dedicatedProduct
    ? products
        .filter((p) => p.id !== dedicatedProduct.id)
        .map((candidate, index) => {
          const sharedMoments = candidate.occasions.filter((slug) =>
            dedicatedProduct.occasions.includes(slug)
          ).length;
          return { candidate, sharedMoments, index };
        })
        .sort((a, b) => {
          if (b.sharedMoments !== a.sharedMoments) {
            return b.sharedMoments - a.sharedMoments;
          }
          if (Number(b.candidate.isBestSeller) !== Number(a.candidate.isBestSeller)) {
            return Number(b.candidate.isBestSeller) - Number(a.candidate.isBestSeller);
          }
          return a.index - b.index;
        })
        .slice(0, 4)
        .map((entry) => entry.candidate)
    : [];

  if (activeRoute === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#F7F4EF] flex items-center justify-center p-6 text-center">
            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#777C68]">
                Maya&apos;s Flower Shop
              </p>
              <p className="font-serif text-2xl text-[#493D36]">
                Opening Studio Admin…
              </p>
            </div>
          </div>
        }
      >
        <AdminDashboard
          activeSection={adminSection}
          onSelectSection={(section) =>
            syncUrlAndNavigate('admin', 'all', section)
          }
          onExitToStorefront={() => {
            setCatalogRefreshKey((k) => k + 1);
            syncUrlAndNavigate('home');
          }}
        />
      </Suspense>
    );
  }

  const activeShopOccasion: OccasionSlug =
    selectedOccasionFilter !== 'all'
      ? selectedOccasionFilter
      : occasions[0]?.id ?? 'celebrations';
  const activeShopOccasionTitle =
    occasions.find((occasion) => occasion.id === activeShopOccasion)?.title ??
    'Shop Flowers';

  const shopStickySubBar =
    activeRoute === 'shop' && occasions.length > 0 ? (
      <div
        aria-hidden={!shopStickyTabsVisible}
        className={`bg-[#F7F4EF]/95 backdrop-blur-sm border-b border-[#E9DED3] transition-opacity duration-150 ${
          shopStickyTabsVisible
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="max-w-[1520px] mx-auto px-3 sm:px-8 lg:px-12 xl:px-16 py-2.5 flex items-center justify-center lg:justify-between gap-4">
          <span className="hidden lg:block font-serif text-[22px] font-normal text-[#493D36] leading-none whitespace-nowrap">
            {activeShopOccasionTitle}
          </span>
          <div className="w-full lg:w-auto flex">
            <div
              role="tablist"
              aria-label="Filter collection by moment"
              className="mx-auto lg:mx-0 flex flex-nowrap items-center gap-1.5 sm:gap-2.5 lg:gap-3 overflow-x-auto max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {occasions.map((occasion) => {
                const active = activeShopOccasion === occasion.id;
                return (
                  <button
                    key={occasion.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleChangeShopOccasionTab(occasion.id)}
                    className={`px-3 sm:px-4 py-1.5 sm:py-2 text-[11.5px] sm:text-[13px] tracking-[0.11em] uppercase border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                        : 'bg-transparent text-[#493D36]/80 border-[#E9DED3] hover:border-[#493D36] hover:text-[#493D36]'
                    }`}
                  >
                    {occasion.title}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    ) : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] text-[#493D36]">
      {/* SECTION A — HEADER */}
      <Header
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={(id) => handleSelectBranch(id, true)}
        bagCount={totalBagCount}
        onOpenBag={() => openBagDrawer('bag')}
        onOpenAccount={() => setAccountOpen(true)}
        stickySubBar={shopStickySubBar}
      />

      <main className="flex-1">
        {activeRoute === 'home' && (
          <>
            {/* SECTION B — HERO */}
            <HeroSection
              content={landingContent?.hero ?? null}
              loading={!catalogLoaded}
              onShopCollection={() => handleNavigate('shop')}
            />

            {/* SECTION C — SHOP BY OCCASION */}
            <OccasionsSection
              occasions={occasions}
              loading={!catalogLoaded}
              onSelectOccasion={handleSelectOccasion}
            />

            {/* SECTION D — BEST SELLERS */}
            <BestSellersSection
              products={bestSellers}
              loading={!catalogLoaded}
              onViewProduct={openProductPage}
            />

            {/* SECTION E — BRAND STORY */}
            <BrandStorySection
              content={landingContent?.ourCraft ?? null}
              loading={!catalogLoaded}
              onAboutClick={() => handleNavigate('about')}
            />

            {/* SECTION F — ATELIER ORDERING, DELIVERY & PAYMENT GUIDE */}
            <AtelierGuideSection
              selectedBranch={selectedBranch}
              onContactClick={() => handleNavigate('contact')}
            />
          </>
        )}

        {activeRoute === 'shop' && (
          <ShopCollectionView
            products={products}
            occasions={occasions}
            loading={!catalogLoaded}
            selectedOccasion={selectedOccasionFilter}
            selectedBranch={selectedBranch}
            onSelectOccasion={handleChangeShopOccasionTab}
            onViewProduct={openProductPage}
            onStickyTabsChange={setShopStickyTabsVisible}
          />
        )}

        {activeRoute === 'product' && (
          <ProductDetailPageView
            product={dedicatedProduct}
            relatedProducts={relatedProductsForDedicated}
            selectedBranch={selectedBranch}
            catalogLoaded={catalogLoaded}
            backLabel={productBackLabel}
            onBack={handleBackFromProduct}
            onBrowseCollection={() => handleNavigate('shop')}
            onSelectMoment={handleSelectOccasion}
            onAddToBag={handleAddToBag}
            onDirectInquire={handleDirectInquire}
            onSelectRelated={(item) =>
              syncUrlAndNavigate('product', 'all', 'overview', item.slug)
            }
          />
        )}

        {activeRoute === 'occasions' && (
          <OccasionsPageView
            occasions={occasions}
            loading={!catalogLoaded}
            onExploreOccasion={handleSelectOccasion}
          />
        )}

        {activeRoute === 'about' && (
          <AboutUsView
            ourCraft={landingContent?.ourCraft ?? null}
            loading={!catalogLoaded}
            onShopClick={() => handleNavigate('shop')}
          />
        )}

        {activeRoute === 'contact' && (
          <ContactView
            branches={branches}
            selectedBranchId={selectedBranchId}
            defaultPhone={customerPhone}
            onInquirySubmitted={() => setInquiryRefreshKey((k) => k + 1)}
          />
        )}

        {activeRoute === 'track' && (
          <TrackOrderPage
            branches={branches}
            initialReceipt={trackReceipt}
            onContactStudio={() => handleNavigate('contact')}
          />
        )}

        {activeRoute === 'privacy' && (
          <PrivacyPolicyPage
            branches={branches}
            onNavigate={handleNavigate}
          />
        )}

        {(activeRoute === 'sign-in' || activeRoute === 'sign-up') && (
          <ClerkAuthPageView
            mode={activeRoute}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'account' && (
          <CustomerAccountView
            branches={branches}
            selectedBranchId={selectedBranchId}
            onSelectBranch={(id) => handleSelectBranch(id, false)}
            onNavigate={handleNavigate}
            onTrackOrder={handleTrackReceipt}
            bagItems={bagItems}
            onUpdateBagQuantity={handleUpdateQuantity}
            onRemoveBagItem={handleRemoveBagItem}
            onOpenBag={() => openBagDrawer('inquiry')}
            inquiryRefreshKey={inquiryRefreshKey}
          />
        )}
      </main>

      {/* SECTION F — FOOTER */}
      <Footer
        branches={branches}
        onNavigate={handleNavigate}
        onOpenPolicy={setPolicyDoc}
        compactOnMobile={activeRoute === 'shop' || activeRoute === 'product'}
      />

      {/* Interactive Drawers & Modals */}
      <BagDrawer
        open={bagOpen}
        initialView={bagInitialView}
        items={bagItems}
        branches={branches}
        selectedBranch={selectedBranch}
        onSelectBranch={(id) => handleSelectBranch(id, true)}
        defaultPhone={customerPhone}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveBagItem}
        onInquireStudio={() => handleNavigate('contact')}
        onInquirySubmitted={() => setInquiryRefreshKey((k) => k + 1)}
      />

      <AccountDrawer
        open={accountOpen}
        branches={branches}
        selectedBranchId={selectedBranchId}
        bagCount={totalBagCount}
        onSelectBranch={(id) => handleSelectBranch(id, true)}
        onOpenBag={() => openBagDrawer('bag')}
        onNavigate={handleNavigate}
        onClose={() => setAccountOpen(false)}
      />

      <PolicyModal
        documentType={policyDoc}
        onClose={() => setPolicyDoc(null)}
      />

      <StudioConciergeWidget
        branches={branches}
        selectedBranch={selectedBranch}
        onSelectBranch={(id) => handleSelectBranch(id, true)}
        isHomePage={activeRoute === 'home'}
        hidden={Boolean(bagOpen || accountOpen || policyDoc)}
      />
    </div>
  );
}
