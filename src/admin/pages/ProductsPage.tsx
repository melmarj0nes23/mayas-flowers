import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Filter,
  Flower2,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AdminProduct } from '../../types/admin';
import type { BranchId, OccasionSlug } from '../../types/storefront';
import { normalizeOccasionList } from '../../utils/momentCategories';
import {
  buildProductImageAlt,
  cleanProductName,
  normalizeProductNameKey,
} from '../../utils/productText';
import {
  adminApi,
  formatPhp,
  parsePesoInputToCentavos,
} from '../api/adminClient';
import { AdminAccordion, AdminRowAccordion } from '../components/AdminAccordion';
import { AdminStatusBadge } from '../components/AdminStatusBadge';
import {
  formatKb,
  optimizeImageForR2,
} from '../utils/imageOptimizer';

const DEFAULT_PRODUCT_IMAGE =
  '/src/assets/images/product_maya_classic_1796464755430.jpg';
const MAX_BEST_SELLERS = 16;

const OCCASION_OPTIONS: Array<{ id: OccasionSlug; label: string }> = [
  { id: 'celebrations', label: 'Celebrations' },
  { id: 'wedding', label: 'Wedding' },
  { id: 'sympathy', label: 'Sympathy' },
  { id: 'altars', label: 'Altars' },
];

const OCCASION_LABEL_MAP: Record<string, string> = Object.fromEntries(
  OCCASION_OPTIONS.map((o) => [o.id, o.label])
);

type ProductOccasionFilter = 'all' | 'uncategorized' | OccasionSlug;
type ProductBranchFilter = 'all' | BranchId;
type ProductStatusFilter = 'all' | 'active' | 'inactive' | 'best-seller';

export function ProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [occasionFilter, setOccasionFilter] =
    useState<ProductOccasionFilter>('all');
  const [branchFilter, setBranchFilter] = useState<ProductBranchFilter>('all');
  const [statusFilter, setStatusFilter] = useState<ProductStatusFilter>('all');

  // Form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [copiedProductId, setCopiedProductId] = useState<string | null>(null);
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [pricePesos, setPricePesos] = useState('');
  const [imageUrl, setImageUrl] = useState(DEFAULT_PRODUCT_IMAGE);
  const [occasions, setOccasions] = useState<string[]>(['celebrations']);
  const [availableBranches, setAvailableBranches] = useState<BranchId[]>([
    'calaca',
    'lemery',
  ]);
  const [stemsNote, setStemsNote] = useState('');
  const [wrappingNote, setWrappingNote] = useState('');
  const [dimensionsNote, setDimensionsNote] = useState('');
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isActive, setIsActive] = useState(true);

  // R2 Upload state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadStage, setUploadStage] = useState<
    'idle' | 'optimizing' | 'uploading'
  >('idle');
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApi.getProducts();
      setProducts(res.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const resetUploadFeedback = () => {
    setUploadStage('idle');
    setUploadNotice(null);
    setUploadError(null);
    setDragActive(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const toSlugPreview = (raw: string) =>
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setSlug('');
    setSlugTouched(false);
    setShortDescription('');
    setFullDescription('');
    setPricePesos('');
    setImageUrl(DEFAULT_PRODUCT_IMAGE);
    setOccasions(['celebrations']);
    setAvailableBranches(['calaca', 'lemery']);
    setStemsNote('');
    setWrappingNote('');
    setDimensionsNote('');
    setIsBestSeller(false);
    setIsActive(true);
    setFormError(null);
    resetUploadFeedback();
    setModalOpen(true);
  };

  const openEditModal = (product: AdminProduct) => {
    setEditingId(product.id);
    setName(product.name);
    setSlug(product.slug);
    setSlugTouched(true);
    setShortDescription(product.shortDescription);
    setFullDescription(product.fullDescription);
    setPricePesos(
      product.priceCentavos > 0
        ? (product.priceCentavos / 100).toFixed(2).replace(/\.00$/, '')
        : ''
    );
    setImageUrl(product.imageUrl);
    setOccasions(normalizeOccasionList(product.occasions));
    setAvailableBranches(product.availableBranches);
    setStemsNote(product.stemsNote);
    setWrappingNote(product.wrappingNote);
    setDimensionsNote(product.dimensionsNote);
    setIsBestSeller(product.isBestSeller);
    setIsActive(product.isActive);
    setFormError(null);
    resetUploadFeedback();
    setModalOpen(true);
  };

  const handleCopyShareUrl = async (product: AdminProduct) => {
    const shareUrl = `${window.location.origin}/product/${encodeURIComponent(
      product.slug || product.id
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedProductId(product.id);
      window.setTimeout(() => {
        setCopiedProductId((curr) => (curr === product.id ? null : curr));
      }, 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const processAndUploadFile = async (selectedFile: File) => {
    setUploadError(null);
    setUploadNotice(null);
    setUploadStage('optimizing');

    try {
      const optimized = await optimizeImageForR2(selectedFile);
      setUploadStage('uploading');

      const uploaded = await adminApi.uploadProductImage(optimized.file);
      setImageUrl(uploaded.url);
      setUploadNotice(
        `Optimized ${formatKb(optimized.originalBytes)} → ${formatKb(uploaded.sizeBytes)} (${optimized.width}×${optimized.height}) · Saved to R2 CDN`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Unable to optimize and upload image.'
      );
    } finally {
      setUploadStage('idle');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processAndUploadFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (uploadStage !== 'idle') return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processAndUploadFile(file);
    }
  };

  const duplicateNameMatch = useMemo(() => {
    const candidateKey = normalizeProductNameKey(name);
    if (!candidateKey) return null;
    return (
      products.find(
        (product) =>
          product.id !== editingId &&
          normalizeProductNameKey(product.name) === candidateKey
      ) ?? null
    );
  }, [name, products, editingId]);

  const duplicateSlugMatch = useMemo(() => {
    const candidateSlug = toSlugPreview(slug || name);
    if (!candidateSlug) return null;
    return (
      products.find(
        (product) =>
          product.id !== editingId &&
          product.slug.toLowerCase() === candidateSlug
      ) ?? null
    );
  }, [slug, name, products, editingId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedName = cleanProductName(name);
    const trimmedPrice = pricePesos.trim();
    const priceCentavos =
      trimmedPrice === '' ? 0 : parsePesoInputToCentavos(trimmedPrice);
    if (!trimmedName || !shortDescription.trim()) {
      setFormError('Arrangement name and short description are required.');
      return;
    }
    if (duplicateNameMatch) {
      setFormError(
        `An arrangement named "${duplicateNameMatch.name}" already exists. Please choose a unique name.`
      );
      return;
    }
    if (editingId && duplicateSlugMatch) {
      setFormError(
        `The URL slug "/product/${duplicateSlugMatch.slug}" is already used by "${duplicateSlugMatch.name}". Please edit the slug.`
      );
      return;
    }

    setSaving(true);
    try {
      const normalizedSlug = toSlugPreview(slug || trimmedName);
      const trimmedShortDesc = shortDescription.trim();
      const payload = {
        name: trimmedName,
        ...(normalizedSlug ? { slug: normalizedSlug } : {}),
        shortDescription: trimmedShortDesc,
        fullDescription: fullDescription.trim() || trimmedShortDesc,
        priceCentavos,
        imageUrl: imageUrl.trim(),
        imageAlt: buildProductImageAlt(trimmedName, trimmedShortDesc),
        occasions,
        availableBranches:
          availableBranches.length > 0 ? availableBranches : (['calaca', 'lemery'] as BranchId[]),
        stemsNote: stemsNote.trim(),
        wrappingNote: wrappingNote.trim(),
        dimensionsNote: dimensionsNote.trim(),
        isBestSeller,
        isActive,
      };
      if (editingId) {
        await adminApi.updateProduct(editingId, payload);
      } else {
        await adminApi.createProduct(payload);
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save product.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (product: AdminProduct) => {
    try {
      await adminApi.updateProduct(product.id, { isActive: !product.isActive });
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update status.'
      );
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminApi.deleteProduct(id);
      setConfirmDeleteId(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  const toggleOccasion = (slug: string) => {
    setOccasions((prev) =>
      prev.includes(slug) ? prev.filter((o) => o !== slug) : [...prev, slug]
    );
  };

  const toggleBranch = (branch: BranchId) => {
    setAvailableBranches((prev) =>
      prev.includes(branch)
        ? prev.filter((b) => b !== branch)
        : [...prev, branch]
    );
  };

  const bestSellerCount = products.filter((p) => p.isBestSeller).length;
  const bestSellerLimitReached = !isBestSeller && bestSellerCount >= MAX_BEST_SELLERS;

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    occasionFilter !== 'all' ||
    branchFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setOccasionFilter('all');
    setBranchFilter('all');
    setStatusFilter('all');
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (q) {
        const haystack = [
          product.name,
          product.slug,
          product.shortDescription,
          product.stemsNote,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      const normalizedOccasions = normalizeOccasionList(product.occasions);
      if (occasionFilter === 'uncategorized') {
        if (normalizedOccasions.length > 0) return false;
      } else if (occasionFilter !== 'all') {
        if (!normalizedOccasions.includes(occasionFilter)) return false;
      }

      if (branchFilter !== 'all') {
        if (!product.availableBranches.includes(branchFilter)) return false;
      }

      if (statusFilter === 'active' && !product.isActive) return false;
      if (statusFilter === 'inactive' && product.isActive) return false;
      if (statusFilter === 'best-seller' && !product.isBestSeller) return false;

      return true;
    });
  }, [products, searchQuery, occasionFilter, branchFilter, statusFilter]);

  const formatOccasionLabels = (slugs: string[]) => {
    const normalized = normalizeOccasionList(slugs);
    if (normalized.length === 0) return 'Uncategorized';
    return normalized.map((s) => OCCASION_LABEL_MAP[s] ?? s).join(', ');
  };

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
          {error}
        </div>
      )}

      {/* Top Summary + Filter Toolbar */}
      <div className="bg-white border border-[#E9DED3] p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs sm:text-sm">
            <span className="text-[#6A5E56]">
              {hasActiveFilters ? (
                <>
                  Showing{' '}
                  <span className="font-medium text-[#493D36] tabular-nums">
                    {filteredProducts.length}
                  </span>{' '}
                  of{' '}
                  <span className="font-medium text-[#493D36] tabular-nums">
                    {products.length}
                  </span>{' '}
                  {products.length === 1 ? 'arrangement' : 'arrangements'}
                </>
              ) : (
                <>
                  <span className="font-medium text-[#493D36] tabular-nums">
                    {products.length}
                  </span>{' '}
                  {products.length === 1 ? 'arrangement' : 'arrangements'}
                </>
              )}
            </span>
            <span className="text-[#777C68] text-xs">
              Best Sellers:{' '}
              <span className="font-medium text-[#493D36] tabular-nums">
                {bestSellerCount}/{MAX_BEST_SELLERS}
              </span>
            </span>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#493D36] text-white text-xs sm:text-sm font-medium hover:bg-[#3A302A] transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Arrangement</span>
          </button>
        </div>

        {/* Compact Multi-Criteria Filters */}
        <div className="pt-2.5 border-t border-[#E9DED3] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 text-xs">
          <div className="relative sm:col-span-2 lg:col-span-4 min-w-0">
            <Search
              className="w-3.5 h-3.5 text-[#7D7068] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, slug, or stems..."
              aria-label="Search arrangements"
              className="w-full pl-8 pr-7 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] placeholder:text-[#8E8178] focus:outline-none focus:border-[#493D36]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#7D7068] hover:text-[#493D36]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3 min-w-0">
            <select
              value={occasionFilter}
              onChange={(e) =>
                setOccasionFilter(e.target.value as ProductOccasionFilter)
              }
              aria-label="Filter by moment"
              className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
            >
              <option value="all">All Moments</option>
              {OCCASION_OPTIONS.map((occ) => (
                <option key={occ.id} value={occ.id}>
                  {occ.label}
                </option>
              ))}
              <option value="uncategorized">Uncategorized</option>
            </select>
          </div>

          <div className="lg:col-span-2 min-w-0">
            <select
              value={branchFilter}
              onChange={(e) =>
                setBranchFilter(e.target.value as ProductBranchFilter)
              }
              aria-label="Filter by branch"
              className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
            >
              <option value="all">All Branches</option>
              <option value="calaca">Calaca</option>
              <option value="lemery">Lemery</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 min-w-0">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ProductStatusFilter)
              }
              aria-label="Filter by status"
              className="w-full px-2.5 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] focus:outline-none focus:border-[#493D36]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Hidden Only</option>
              <option value="best-seller">Best Sellers</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                title="Clear all filters"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-2 border border-[#E9DED3] bg-[#FAF8F4] text-[#493D36] hover:bg-[#EFE9E0] shrink-0 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E9DED3]">
        {loading ? (
          <div className="p-4 space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 bg-[#F7F4EF] animate-pulse" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="px-5 py-12 text-center max-w-md mx-auto">
            <Flower2 className="w-7 h-7 text-[#C9AFA3] mx-auto mb-2.5" />
            <p className="font-serif text-xl text-[#493D36] mb-1.5">
              Your catalog is empty
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-5">
              Add your signature bouquets and seasonal arrangements with branch
              availability and pricing in Philippine pesos.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#493D36] text-white text-sm font-medium hover:bg-[#3A302A]"
            >
              <Plus className="w-4 h-4" />
              <span>Add First Arrangement</span>
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="px-5 py-10 text-center max-w-md mx-auto">
            <Filter className="w-6 h-6 text-[#C9AFA3] mx-auto mb-2" />
            <p className="font-serif text-lg text-[#493D36] mb-1">
              No arrangements match these filters
            </p>
            <p className="text-xs sm:text-sm text-[#6A5E56] mb-4">
              Try adjusting your search term, occasion, branch, or status filter.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#493D36] text-[#493D36] text-xs font-medium hover:bg-[#F7F4EF]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Filters</span>
            </button>
          </div>
        ) : (
          <>
            {/* Mobile & Tablet Accordion Rows */}
            <div className="lg:hidden divide-y divide-[#E9DED3]">
              {filteredProducts.map((product) => (
                <AdminRowAccordion
                  key={product.id}
                  header={
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={product.imageUrl}
                        alt={product.imageAlt}
                        loading="lazy"
                        decoding="async"
                        className="w-11 h-12 object-cover bg-[#F7F4EF] border border-[#E9DED3] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-[#493D36] truncate">
                            {product.name}
                          </span>
                          <span className="text-xs font-medium tabular-nums text-[#493D36] shrink-0">
                            {product.priceCentavos > 0
                              ? formatPhp(product.priceCentavos)
                              : 'Quote Only'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <AdminStatusBadge
                            value={product.isActive ? 'active' : 'inactive'}
                          />
                          {product.isBestSeller && (
                            <span className="text-[10px] uppercase tracking-[0.12em] text-[#777C68]">
                              Best Seller
                            </span>
                          )}
                          {product.occasions.length > 0 && (
                            <span className="text-[11px] text-[#6A5E56] truncate">
                              · {formatOccasionLabels(product.occasions)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  }
                >
                  <p className="text-[#493D36] leading-relaxed">
                    {product.shortDescription}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6A5E56]">
                    <span>
                      Moments: {formatOccasionLabels(product.occasions)}
                    </span>
                    <span className="capitalize">
                      Branches: {product.availableBranches.join(', ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#777C68] truncate">
                    /product/{product.slug}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#493D36] text-white text-xs font-medium"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyShareUrl(product)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E9DED3] text-[#493D36] text-xs"
                    >
                      {copiedProductId === product.id ? (
                        <Check className="w-3 h-3 text-[#777C68]" />
                      ) : (
                        <Link2 className="w-3 h-3" />
                      )}
                      <span>
                        {copiedProductId === product.id ? 'Copied' : 'Link'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(product)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-[#E9DED3] text-[#493D36] text-xs"
                    >
                      <Power className="w-3 h-3" />
                      <span>{product.isActive ? 'Hide' : 'Show'}</span>
                    </button>
                    {confirmDeleteId === product.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(product.id)}
                        className="ml-auto px-2.5 py-1.5 bg-[#8F4A43] text-white text-xs font-medium"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        className="ml-auto p-1.5 bg-white border border-[#E9DED3] text-[#8F4A43]"
                        aria-label={`Delete ${product.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </AdminRowAccordion>
              ))}
            </div>

            {/* Desktop Compact Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E9DED3] bg-[#F7F4EF]/60 text-[10px] uppercase tracking-[0.14em] text-[#6A5E56]">
                    <th className="py-2.5 px-4 font-medium">Arrangement</th>
                    <th className="py-2.5 px-3 font-medium">Moments</th>
                    <th className="py-2.5 px-3 font-medium">Branches</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 px-3 font-medium text-right">Ref. Price</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9DED3] text-xs sm:text-sm">
                  {filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-[#F7F4EF]/40">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={product.imageUrl}
                            alt={product.imageAlt}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-11 object-cover bg-[#F7F4EF] border border-[#E9DED3] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-[#493D36] leading-tight">
                              {product.name}
                              {product.isBestSeller && (
                                <span className="ml-2 text-[10px] uppercase tracking-[0.12em] text-[#777C68]">
                                  · Best Seller
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#6A5E56] line-clamp-1 max-w-md">
                              {product.shortDescription}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#6A5E56] max-w-[180px]">
                        {formatOccasionLabels(product.occasions)}
                      </td>
                      <td className="py-2.5 px-3 text-[#6A5E56] capitalize whitespace-nowrap">
                        {product.availableBranches.join(', ')}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <AdminStatusBadge
                          value={product.isActive ? 'active' : 'inactive'}
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium tabular-nums whitespace-nowrap">
                        {product.priceCentavos > 0
                          ? formatPhp(product.priceCentavos)
                          : 'Quote Only'}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyShareUrl(product)}
                            className="p-1.5 border border-[#E9DED3] text-[#493D36] hover:bg-[#F7F4EF]"
                            aria-label={`Copy share URL for ${product.name}`}
                            title={`Copy share link (/product/${product.slug})`}
                          >
                            {copiedProductId === product.id ? (
                              <Check className="w-3.5 h-3.5 text-[#777C68]" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(product)}
                            className="p-1.5 border border-[#E9DED3] text-[#493D36] hover:bg-[#F7F4EF]"
                            aria-label={`Edit ${product.name}`}
                            title="Edit arrangement"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(product)}
                            className="px-2 py-1 border border-[#E9DED3] text-xs font-medium text-[#493D36] hover:bg-[#F7F4EF] inline-flex items-center gap-1"
                          >
                            <Power className="w-3 h-3" />
                            <span>
                              {product.isActive ? 'Hide' : 'Show'}
                            </span>
                          </button>
                          {confirmDeleteId === product.id ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(product.id)}
                              className="px-2 py-1 bg-[#8F4A43] text-white text-xs font-medium"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              className="p-1.5 border border-[#E9DED3] text-[#6A5E56] hover:text-[#8F4A43] hover:bg-[#F7F4EF]"
                              aria-label={`Delete ${product.name}`}
                              title="Delete arrangement"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="fixed inset-0 bg-[#493D36]/40"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative bg-white border border-[#E9DED3] w-full max-w-2xl max-h-[92dvh] overflow-y-auto p-4 sm:p-6 z-10">
            <div className="flex items-center justify-between border-b border-[#E9DED3] pb-3 mb-4">
              <h2 className="font-serif text-xl sm:text-2xl text-[#493D36]">
                {editingId ? 'Edit Arrangement' : 'Add Arrangement'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#6A5E56] hover:text-[#493D36]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-3 p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-xs sm:text-sm text-[#8F4A43]">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Arrangement Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    aria-invalid={Boolean(duplicateNameMatch)}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!slugTouched) {
                        setSlug(toSlugPreview(nextName));
                      }
                    }}
                    className={`w-full px-3 py-2 bg-[#F7F4EF] border ${
                      duplicateNameMatch
                        ? 'border-[#C97A73] focus:outline-none focus:border-[#8F4A43]'
                        : 'border-[#E9DED3]'
                    }`}
                  />
                  {duplicateNameMatch ? (
                    <p
                      role="alert"
                      className="mt-1.5 flex items-start gap-1.5 text-[11.5px] leading-snug text-[#8F4A43]"
                    >
                      <AlertTriangle
                        className="w-3.5 h-3.5 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>
                        Already used by &ldquo;{duplicateNameMatch.name}&rdquo; (
                        {formatOccasionLabels(duplicateNameMatch.occasions)}). Choose a unique name.
                      </span>
                    </p>
                  ) : name.trim().length > 0 ? (
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[#5F6950]">
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Name available</span>
                    </p>
                  ) : null}
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                    Internal Ref. Price (₱)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={pricePesos}
                    onChange={(e) => setPricePesos(e.target.value)}
                    placeholder="Hidden on storefront"
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] tabular-nums"
                  />
                  <p className="mt-1 text-[11px] text-[#7D7068]">
                    Private staff reference only — never shown publicly.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Shareable URL Slug (/product/...)
                </label>
                <div
                  className={`flex items-center bg-[#F7F4EF] border ${
                    editingId && duplicateSlugMatch
                      ? 'border-[#C97A73]'
                      : 'border-[#E9DED3]'
                  }`}
                >
                  <span className="pl-3 pr-1 text-xs text-[#7D7068] select-none">
                    /product/
                  </span>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(toSlugPreview(e.target.value));
                    }}
                    placeholder="the-maya-classic"
                    className="w-full pr-3 py-2 bg-transparent text-xs text-[#493D36] focus:outline-none"
                  />
                </div>
                {editingId && duplicateSlugMatch && (
                  <p className="mt-1 text-[11px] text-[#8F4A43]">
                    Slug already used by &ldquo;{duplicateSlugMatch.name}&rdquo;. Please adjust it.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Short Description *
                </label>
                <input
                  type="text"
                  required
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div>
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-1">
                  Full Editorial Description
                </label>
                <textarea
                  rows={3}
                  value={fullDescription}
                  onChange={(e) => setFullDescription(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                />
              </div>

              <div className="space-y-3">
                <label className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56]">
                  Arrangement Photo (Cloudflare R2 · Max 250 KB)
                </label>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                  className={`border border-dashed p-4 transition-colors ${
                    dragActive
                      ? 'border-[#493D36] bg-[#EFE9E0]'
                      : 'border-[#D7C7B8] bg-[#F7F4EF]/70'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="w-20 h-24 bg-[#EFE9E0] border border-[#E9DED3] shrink-0 overflow-hidden flex items-center justify-center">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={name || 'Arrangement preview'}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="w-6 h-6 text-[#9B8D84]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileInputChange}
                        className="sr-only"
                        aria-label="Upload arrangement photo"
                      />

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          disabled={uploadStage !== 'idle'}
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#493D36] text-white text-xs font-medium tracking-wide hover:bg-[#3A302A] disabled:opacity-60"
                        >
                          {uploadStage !== 'idle' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {uploadStage === 'optimizing'
                              ? 'Optimizing under 250 KB...'
                              : uploadStage === 'uploading'
                                ? 'Uploading to R2...'
                                : 'Upload Photo'}
                          </span>
                        </button>
                        <span className="text-xs text-[#6A5E56]">
                          iPhone Camera, Photo Library, or drag & drop
                        </span>
                      </div>

                      <p className="text-[11px] text-[#7D7068] leading-relaxed">
                        Photos are automatically resized, orientation-corrected, and compressed under 250 KB without quality loss before upload to cdn.mayas-flowers.cc.
                      </p>

                      {uploadNotice && (
                        <p className="text-xs text-[#493D36] flex items-start gap-1.5 break-words">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#777C68] shrink-0 mt-0.5" />
                          <span>{uploadNotice}</span>
                        </p>
                      )}

                      {uploadError && (
                        <p className="text-xs text-[#8F4A43]">{uploadError}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-[0.14em] text-[#7D7068] mb-1">
                    Image CDN URL / Path
                  </label>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://cdn.mayas-flowers.cc/products/..."
                    className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3] text-xs text-[#493D36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-2">
                    Shop by the Moment
                  </span>
                  <div className="flex flex-wrap gap-3">
                    {OCCASION_OPTIONS.map((occ) => (
                      <label key={occ.id} className="inline-flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={occasions.includes(occ.id)}
                          onChange={() => toggleOccasion(occ.id)}
                        />
                        <span>{occ.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="block text-xs uppercase tracking-[0.14em] text-[#6A5E56] mb-2">
                    Branch Availability
                  </span>
                  <div className="flex flex-wrap gap-4">
                    {(['calaca', 'lemery'] as BranchId[]).map((b) => (
                      <label key={b} className="inline-flex items-center gap-2 capitalize">
                        <input
                          type="checkbox"
                          checked={availableBranches.includes(b)}
                          onChange={() => toggleBranch(b)}
                        />
                        <span>{b}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <AdminAccordion
                compact
                title="Stems, Wrapping & Dimensions (Optional)"
                subtitle="Expand to add floral specification notes."
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                      Stems Note
                    </label>
                    <input
                      type="text"
                      value={stemsNote}
                      onChange={(e) => setStemsNote(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                      Wrapping Note
                    </label>
                    <input
                      type="text"
                      value={wrappingNote}
                      onChange={(e) => setWrappingNote(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-[0.12em] text-[#6A5E56] mb-1">
                      Dimensions
                    </label>
                    <input
                      type="text"
                      value={dimensionsNote}
                      onChange={(e) => setDimensionsNote(e.target.value)}
                      className="w-full px-3 py-2 bg-[#F7F4EF] border border-[#E9DED3]"
                    />
                  </div>
                </div>
              </AdminAccordion>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap gap-6">
                  <label
                    className={`inline-flex items-center gap-2 ${
                      bestSellerLimitReached
                        ? 'opacity-60 cursor-not-allowed'
                        : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isBestSeller}
                      disabled={bestSellerLimitReached}
                      onChange={(e) => setIsBestSeller(e.target.checked)}
                    />
                    <span>
                      Feature as Best Seller ({bestSellerCount} / {MAX_BEST_SELLERS})
                    </span>
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <span>Active on Storefront</span>
                  </label>
                </div>
                {bestSellerLimitReached && (
                  <p className="text-xs text-[#8F4A43]">
                    Maximum of {MAX_BEST_SELLERS} Best Sellers reached on the landing page. Uncheck another arrangement first to feature this item.
                  </p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full sm:w-auto px-4 py-2.5 border border-[#E9DED3] text-[#493D36] hover:bg-[#F7F4EF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    uploadStage !== 'idle' ||
                    Boolean(duplicateNameMatch) ||
                    Boolean(editingId && duplicateSlugMatch)
                  }
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#493D36] text-white font-medium hover:bg-[#3A302A] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? 'Saving...' : 'Save Arrangement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
