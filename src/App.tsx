import { useCallback, useEffect, useState } from 'react';
import { AccountDrawer } from './components/AccountDrawer';
import { BagDrawer } from './components/BagDrawer';
import { BestSellersSection } from './components/BestSellersSection';
import { BrandStorySection } from './components/BrandStorySection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { OccasionsSection } from './components/OccasionsSection';
import { PolicyModal } from './components/PolicyModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import {
  AboutUsView,
  ContactView,
  OccasionsPageView,
  ShopCollectionView,
} from './components/SubPages';
import { BRANCHES, OCCASIONS, SAMPLE_PRODUCTS } from './data/sampleStorefrontData';
import {
  buildRoutePath,
  getRouteDocumentTitle,
  resolveLocation,
} from './routing/routes';
import { sampleCatalogAdapter } from './services/catalogAdapter';
import type {
  BagItem,
  BranchId,
  BranchInfo,
  OccasionCategory,
  OccasionSlug,
  PolicyDocumentType,
  Product,
  StorefrontRoute,
} from './types/storefront';

export default function App() {
  const initialLocation = resolveLocation(
    window.location.pathname,
    window.location.search
  );

  const [branches, setBranches] = useState<BranchInfo[]>(BRANCHES);
  const [occasions, setOccasions] = useState<OccasionCategory[]>(OCCASIONS);
  const [products, setProducts] = useState<Product[]>(SAMPLE_PRODUCTS);

  const [activeRoute, setActiveRoute] = useState<StorefrontRoute>(
    initialLocation.route
  );
  const [selectedBranchId, setSelectedBranchId] = useState<BranchId>('calaca');
  const [selectedOccasionFilter, setSelectedOccasionFilter] = useState<
    OccasionSlug | 'all'
  >(initialLocation.occasionFilter);

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [policyDoc, setPolicyDoc] = useState<PolicyDocumentType | null>(null);
  const [bagItems, setBagItems] = useState<BagItem[]>([]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      sampleCatalogAdapter.getBranches(),
      sampleCatalogAdapter.getOccasions(),
      sampleCatalogAdapter.getProducts(),
    ]).then(([branchData, occasionData, productData]) => {
      if (!mounted) return;
      setBranches(branchData);
      setOccasions(occasionData);
      setProducts(productData);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    document.title = getRouteDocumentTitle(activeRoute, selectedOccasionFilter);
  }, [activeRoute, selectedOccasionFilter]);

  useEffect(() => {
    const handlePopState = () => {
      const resolved = resolveLocation(
        window.location.pathname,
        window.location.search
      );
      setActiveRoute(resolved.route);
      setSelectedOccasionFilter(resolved.occasionFilter);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const syncUrlAndNavigate = useCallback(
    (route: StorefrontRoute, occasion: OccasionSlug | 'all' = 'all') => {
      const targetPath = buildRoutePath(route, occasion);
      if (window.location.pathname !== targetPath) {
        window.history.pushState({ route, occasion }, '', targetPath);
      }
      setActiveRoute(route);
      setSelectedOccasionFilter(occasion);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? branches[0];

  const totalBagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleNavigate = (route: StorefrontRoute) => {
    syncUrlAndNavigate(route, 'all');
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
  };

  const handleAddToBag = (product: Product) => {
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
    setActiveProduct(null);
    setBagOpen(true);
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

  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F4EF] text-[#493D36]">
      {/* SECTION A — HEADER */}
      <Header
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        bagCount={totalBagCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
      />

      <main className="flex-1">
        {activeRoute === 'home' && (
          <>
            {/* SECTION B — HERO */}
            <HeroSection onShopCollection={() => handleNavigate('shop')} />

            {/* SECTION C — SHOP BY OCCASION */}
            <OccasionsSection
              occasions={occasions}
              onSelectOccasion={handleSelectOccasion}
            />

            {/* SECTION D — BEST SELLERS */}
            <BestSellersSection
              products={bestSellers}
              onViewProduct={setActiveProduct}
            />

            {/* SECTION E — BRAND STORY */}
            <BrandStorySection onAboutClick={() => handleNavigate('about')} />
          </>
        )}

        {activeRoute === 'shop' && (
          <ShopCollectionView
            products={products}
            occasions={occasions}
            selectedOccasion={selectedOccasionFilter}
            selectedBranch={selectedBranch}
            onSelectOccasion={handleChangeShopOccasionTab}
            onViewProduct={setActiveProduct}
          />
        )}

        {activeRoute === 'occasions' && (
          <OccasionsPageView
            occasions={occasions}
            onExploreOccasion={handleSelectOccasion}
          />
        )}

        {activeRoute === 'about' && (
          <AboutUsView onShopClick={() => handleNavigate('shop')} />
        )}

        {activeRoute === 'contact' && (
          <ContactView branches={branches} selectedBranchId={selectedBranchId} />
        )}
      </main>

      {/* SECTION F — FOOTER */}
      <Footer
        branches={branches}
        onNavigate={handleNavigate}
        onOpenPolicy={setPolicyDoc}
      />

      {/* Interactive Phase 1 Modals & Drawers */}
      <ProductDetailModal
        product={activeProduct}
        selectedBranch={selectedBranch}
        onClose={() => setActiveProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        selectedBranch={selectedBranch}
        onClose={() => setBagOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveBagItem}
        onInquireStudio={() => handleNavigate('contact')}
      />

      <AccountDrawer
        open={accountOpen}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        onClose={() => setAccountOpen(false)}
      />

      <PolicyModal
        documentType={policyDoc}
        onClose={() => setPolicyDoc(null)}
      />
    </div>
  );
}
