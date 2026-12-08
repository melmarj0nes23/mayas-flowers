import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowLeft, Check, Share2 } from 'lucide-react';
import type { BranchInfo, OccasionSlug, Product } from '../types/storefront';
import { OCCASION_LABELS } from '../utils/momentCategories';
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
  const [zoomed, setZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  useEffect(() => {
    setCopied(false);
    setZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
  }, [product?.id]);

  const handleImageClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!zoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      setZoomOrigin({
        x: Math.min(100, Math.max(0, x)),
        y: Math.min(100, Math.max(0, y)),
      });
      setZoomed(true);
    } else {
      setZoomed(false);
    }
  };

  const handleImageMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    if (!zoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({
      x: Math.min(100, Math.max(0, x)),
      y: Math.min(100, Math.max(0, y)),
    });
  };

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
                onClick={handleImageClick}
                onMouseMove={handleImageMouseMove}
                onMouseLeave={() => setZoomed(false)}
                aria-label={zoomed ? `Zoom out on ${product.name}` : `Zoom in on ${product.name}`}
                aria-pressed={zoomed}
                className={`relative w-full h-full lg:w-auto lg:h-auto block overflow-hidden lg:border lg:border-[#E9DED3] focus-visible:outline-[#493D36] ${
                  zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                }`}
              >
                <div
                  style={{
                    transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    transform: zoomed ? 'scale(2)' : 'scale(1)',
                  }}
                  className="w-full h-full transition-transform duration-200 ease-out"
                >
                  <EditorialImage
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    className="w-full h-full object-cover lg:block lg:w-auto lg:max-w-full lg:h-auto lg:max-h-[82dvh]"
                  />
                </div>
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
    </section>
  );
}
