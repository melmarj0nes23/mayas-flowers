import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Share2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { BranchInfo, OccasionSlug, Product } from '../types/storefront';
import { OCCASION_LABELS } from '../utils/momentCategories';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';
import { EditorialImage } from './EditorialImage';

interface ProductDetailPageViewProps {
  product: Product | null;
  relatedProducts: Product[];
  selectedBranch: BranchInfo;
  catalogLoaded: boolean;
  backLabel?: string;
  onBack: () => void;
  onBrowseCollection: () => void;
  onSelectMoment: (occasion: OccasionSlug) => void;
  onAddToBag: (product: Product) => void;
  onDirectInquire: (product: Product) => void;
  onSelectRelated: (product: Product) => void;
}

export function ProductDetailPageView({
  product,
  relatedProducts,
  catalogLoaded,
  backLabel = 'Back to Shop Flowers',
  onBack,
  onBrowseCollection,
  onSelectMoment,
  onAddToBag,
  onDirectInquire,
  onSelectRelated,
}: ProductDetailPageViewProps) {
  const [copied, setCopied] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);

  useBodyScrollLock(zoomOpen);

  useEffect(() => {
    setCopied(false);
    setZoomOpen(false);
    setZoomedIn(false);
  }, [product?.id]);

  useEffect(() => {
    if (!zoomOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomOpen(false);
        setZoomedIn(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen]);

  if (!product && !catalogLoaded) {
    return (
      <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20">
        <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-6 aspect-square bg-[#E9DED3]/50 animate-pulse" />
            <div className="lg:col-span-6 space-y-4">
              <div className="h-5 w-40 bg-[#E9DED3]/50 animate-pulse" />
              <div className="h-12 w-3/4 bg-[#E9DED3]/50 animate-pulse" />
              <div className="h-24 w-full bg-[#E9DED3]/50 animate-pulse" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="bg-[#F7F4EF] pt-10 pb-16 sm:pt-14 sm:pb-24">
        <div className="max-w-xl mx-auto px-5 text-center space-y-5">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68]">
            Maya&apos;s Flower Shop · Batangas
          </p>
          <h1 className="font-serif text-[36px] sm:text-[46px] font-normal text-[#493D36]">
            Arrangement Not Found
          </h1>
          <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
            This seasonal bouquet may have been archived or moved. Explore our current arrangements available in Calaca and Lemery, Batangas.
          </p>
          <button
            type="button"
            onClick={onBrowseCollection}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Browse Shop Collection</span>
          </button>
        </div>
      </section>
    );
  }

  const shareUrl = `${window.location.origin}/product/${encodeURIComponent(
    product.slug || product.id
  )}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="bg-[#F7F4EF] pt-6 pb-16 sm:pt-8 sm:pb-20 lg:pt-10 lg:pb-24">
      <div className="max-w-[1520px] mx-auto px-0 sm:px-8 lg:px-12 xl:px-16">
        {/* Top Navigation & Share Row */}
        <div className="px-5 sm:px-0 mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-[12px] sm:text-[13px] tracking-[0.14em] uppercase text-[#493D36]/75 hover:text-[#493D36] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 text-[11px] sm:text-[12px] tracking-[0.14em] uppercase text-[#493D36]/75 hover:text-[#493D36] border-b border-[#493D36]/30 pb-0.5 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#777C68]" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share Link</span>
              </>
            )}
          </button>
        </div>

        {/* Main Editorial Product Canvas */}
        <div className="px-5 sm:px-0">
          <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start bg-white border border-[#E9DED3] p-5 sm:p-8 lg:p-10">
            <div className="lg:col-span-6 aspect-square lg:aspect-auto lg:flex lg:items-start lg:justify-center bg-[#E9DED3]/40 lg:bg-transparent overflow-hidden border border-[#E9DED3] lg:border-0">
              <button
                type="button"
                onClick={() => {
                  setZoomedIn(false);
                  setZoomOpen(true);
                }}
                aria-label={`Zoom in on ${product.name}`}
                className="group relative w-full h-full lg:w-auto lg:h-auto block cursor-zoom-in focus-visible:outline-[#493D36]"
              >
                <EditorialImage
                  src={product.imageSrc}
                  alt={product.imageAlt}
                  className="w-full h-full object-cover lg:block lg:w-auto lg:max-w-full lg:h-auto lg:max-h-[82dvh] lg:border lg:border-[#E9DED3] transition-transform duration-500 ease-out group-hover:scale-[1.015]"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#F7F4EF]/92 backdrop-blur-sm border border-[#E9DED3] text-[11px] uppercase tracking-[0.12em] text-[#493D36] shadow-sm transition-opacity duration-200 sm:opacity-85 group-hover:opacity-100"
                >
                  <ZoomIn className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>Zoom</span>
                </span>
              </button>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between gap-7">
              <div>
                {product.occasions.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] tracking-[0.18em] uppercase text-[#777C68] mb-3">
                    {product.occasions.map((slug, index) => (
                      <span key={slug} className="inline-flex items-center gap-2">
                        {index > 0 && <span aria-hidden="true">·</span>}
                        <button
                          type="button"
                          onClick={() => onSelectMoment(slug)}
                          className="hover:text-[#493D36] transition-colors"
                        >
                          {OCCASION_LABELS[slug]}
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="mb-5">
                  <h1 className="font-serif text-[32px] sm:text-[44px] font-normal leading-[1.08] text-[#493D36]">
                    {product.name}
                  </h1>
                  <p className="mt-2.5 text-[12px] tracking-[0.16em] uppercase text-[#777C68]">
                    Seasonal pricing · Crafted to order
                  </p>
                </div>

                <p className="text-[15.5px] sm:text-[16px] leading-[1.75] text-[#493D36]/80 mb-7">
                  {product.fullDescription}
                </p>

                <dl className="border-t border-[#E9DED3] divide-y divide-[#E9DED3] text-[14px]">
                  <div className="py-3.5">
                    <dt className="text-[11px] tracking-[0.14em] uppercase text-[#777C68] mb-1">
                      Batangas Studio Availability
                    </dt>
                    <dd className="text-[#493D36]/85">
                      {product.availableBranches
                        .map((b) =>
                          b === 'calaca' ? 'Calaca, Batangas' : 'Lemery, Batangas'
                        )
                        .join(' · ')}
                    </dd>
                  </div>
                  <div className="py-3.5">
                    <dt className="text-[11px] tracking-[0.14em] uppercase text-[#777C68] mb-1">
                      Delivery &amp; Payment
                    </dt>
                    <dd className="text-[#493D36]/80 leading-relaxed">
                      Same-day cutoff at 2:00 PM (subject to flower availability) · Within 30 km radius · Cash, GCash &amp; Bank Transfer
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="pt-3 border-t border-[#E9DED3] space-y-2.5">
                <button
                  type="button"
                  onClick={() => onDirectInquire(product)}
                  className="w-full py-4 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                >
                  Inquire Now
                </button>
                <button
                  type="button"
                  onClick={() => onAddToBag(product)}
                  className="w-full py-3.5 px-6 bg-[#FFFFFF] border border-[#493D36]/30 text-[#493D36] text-[12px] tracking-[0.15em] uppercase font-medium hover:border-[#493D36] hover:bg-[#F7F4EF] transition-colors"
                >
                  Add to Quote Bag
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Curated Suggestions — You May Also Like */}
        {relatedProducts.length > 0 && (
          <div className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E9DED3]">
            <div className="px-5 sm:px-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6 sm:mb-8">
              <div>
                <p className="text-[11px] tracking-[0.2em] uppercase text-[#777C68] mb-2">
                  Curated Suggestions
                </p>
                <h2 className="font-serif text-[30px] sm:text-[36px] font-normal leading-[1.12] text-[#493D36]">
                  You May Also Like
                </h2>
              </div>
              <button
                type="button"
                onClick={onBrowseCollection}
                className="self-start sm:self-auto text-[12px] tracking-[0.15em] uppercase text-[#493D36] border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap"
              >
                View Full Collection
              </button>
            </div>

            <div className="px-[3px] sm:px-0 grid grid-cols-2 md:grid-cols-4 gap-x-[3px] gap-y-4 sm:gap-x-1 sm:gap-y-5">
              {relatedProducts.map((item) => (
                <article key={item.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectRelated(item)}
                    className="block w-full aspect-square overflow-hidden bg-[#E9DED3]/50 mb-2 text-left cursor-pointer"
                    aria-label={`View ${item.name}`}
                  >
                    <EditorialImage
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="px-2 sm:px-1.5">
                    <h3 className="font-serif text-[18px] sm:text-[20px] font-normal text-[#493D36] mb-1 leading-snug">
                      <button
                        type="button"
                        onClick={() => onSelectRelated(item)}
                        className="text-left hover:text-[#777C68] transition-colors cursor-pointer"
                      >
                        {item.name}
                      </button>
                    </h3>
                    <p className="text-[12.5px] sm:text-[13.5px] leading-[1.45] text-[#493D36]/75 line-clamp-3">
                      {item.shortDescription}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Click-to-Zoom Lightbox */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} full-size preview`}
          className="fixed inset-0 z-50 bg-[#493D36]/85 backdrop-blur-xs flex flex-col"
          onClick={() => {
            setZoomOpen(false);
            setZoomedIn(false);
          }}
        >
          <div
            className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#F7F4EF]/95 border-b border-[#E9DED3] text-[#493D36] shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-serif text-lg sm:text-xl truncate">
              {product.name}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setZoomedIn((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E9DED3] text-xs uppercase tracking-[0.12em] text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                {zoomedIn ? (
                  <>
                    <ZoomOut className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Fit</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>2× Zoom</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoomOpen(false);
                  setZoomedIn(false);
                }}
                aria-label="Close zoomed image"
                className="inline-flex items-center justify-center w-9 h-9 bg-white border border-[#E9DED3] text-[#493D36] hover:border-[#493D36] transition-colors"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>
          </div>

          <div
            className={`flex-1 overflow-auto flex ${
              zoomedIn ? 'items-start justify-start p-4 sm:p-8' : 'items-center justify-center p-4 sm:p-8'
            }`}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomedIn((prev) => !prev);
              }}
              aria-label={zoomedIn ? 'Zoom out' : 'Zoom in closer'}
              className={`block bg-white border border-[#E9DED3] shadow-2xl transition-transform duration-200 ${
                zoomedIn
                  ? 'cursor-zoom-out max-w-none w-[160vw] sm:w-[130vw] lg:w-[110vw] m-auto'
                  : 'cursor-zoom-in max-w-full max-h-[84dvh]'
              }`}
            >
              <EditorialImage
                src={product.imageSrc}
                alt={product.imageAlt}
                className={
                  zoomedIn
                    ? 'w-full h-auto object-contain'
                    : 'max-w-full max-h-[82dvh] w-auto h-auto object-contain'
                }
              />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
