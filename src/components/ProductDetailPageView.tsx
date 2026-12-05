import { useState } from 'react';
import { ArrowLeft, Check, MapPin, Share2 } from 'lucide-react';
import { formatProductPrice } from '../data/sampleStorefrontData';
import type { BranchInfo, Product } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface ProductDetailPageViewProps {
  product: Product | null;
  relatedProducts: Product[];
  selectedBranch: BranchInfo;
  catalogLoaded: boolean;
  onBackToShop: () => void;
  onAddToBag: (product: Product) => void;
  onSelectRelated: (product: Product) => void;
}

export function ProductDetailPageView({
  product,
  relatedProducts,
  selectedBranch,
  catalogLoaded,
  onBackToShop,
  onAddToBag,
  onSelectRelated,
}: ProductDetailPageViewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyShareLink = async () => {
    if (!product) return;
    const shareUrl = `${window.location.origin}/product/${encodeURIComponent(
      product.slug || product.id
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  if (!product && !catalogLoaded) {
    return (
      <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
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
            onClick={onBackToShop}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Browse Shop Collection</span>
          </button>
        </div>
      </section>
    );
  }

  const isAvailableAtBranch = product.availableBranches.includes(selectedBranch.id);

  return (
    <section className="bg-[#F7F4EF] pt-6 pb-14 sm:pt-8 sm:pb-16 lg:pt-10 lg:pb-20">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToShop}
            className="inline-flex items-center gap-2 text-[13px] tracking-[0.14em] uppercase text-[#493D36]/75 hover:text-[#493D36] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
            <span>Back to Shop Flowers</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#E9DED3] bg-white text-[12px] tracking-[0.14em] uppercase text-[#493D36] hover:border-[#493D36] transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#777C68]" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Share Link</span>
              </>
            )}
          </button>
        </div>

        <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start bg-white border border-[#E9DED3] p-5 sm:p-8 lg:p-10">
          <div className="lg:col-span-6 aspect-square bg-[#E9DED3]/40 overflow-hidden border border-[#E9DED3]">
            <EditorialImage
              src={product.imageSrc}
              alt={product.imageAlt}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-6">
            <div>
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-2">
                Maya&apos;s Flower Shop · Calaca &amp; Lemery, Batangas
              </p>
              <h1 className="font-serif text-[36px] sm:text-[46px] font-normal leading-[1.1] text-[#493D36] mb-3">
                {product.name}
              </h1>
              <p className="text-[22px] font-medium tabular-nums text-[#493D36] mb-5">
                {formatProductPrice(product.pricePhp)}
              </p>

              <p className="text-[16px] leading-[1.75] text-[#493D36]/80 mb-7">
                {product.fullDescription}
              </p>

              <dl className="border-t border-[#E9DED3] divide-y divide-[#E9DED3] text-[14px]">
                {product.stemsNote && (
                  <div className="py-3.5">
                    <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                      Botanical Stems
                    </dt>
                    <dd className="text-[#493D36]/85">{product.stemsNote}</dd>
                  </div>
                )}
                {product.wrappingNote && (
                  <div className="py-3.5">
                    <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                      Presentation
                    </dt>
                    <dd className="text-[#493D36]/85">{product.wrappingNote}</dd>
                  </div>
                )}
                {product.dimensionsNote && (
                  <div className="py-3.5">
                    <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                      Dimensions
                    </dt>
                    <dd className="text-[#493D36]/85">{product.dimensionsNote}</dd>
                  </div>
                )}
                <div className="py-3.5">
                  <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                    Batangas Studio Availability
                  </dt>
                  <dd className="text-[#493D36]/85 capitalize">
                    {product.availableBranches
                      .map((b) =>
                        b === 'calaca' ? 'Calaca, Batangas' : 'Lemery, Batangas'
                      )
                      .join(' · ')}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-2 space-y-4">
              <div className="flex items-start gap-2.5 text-[13px] text-[#493D36]/80 bg-[#F7F4EF] px-4 py-3 border border-[#E9DED3]">
                {isAvailableAtBranch ? (
                  <Check className="w-4 h-4 stroke-[1.6] text-[#777C68] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <MapPin className="w-4 h-4 stroke-[1.6] text-[#777C68] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>
                  {isAvailableAtBranch
                    ? `Available for same-day pickup or Batangas delivery from ${selectedBranch.name}.`
                    : `Check custom stem availability with ${selectedBranch.name}.`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onAddToBag(product)}
                className="w-full py-4 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
              >
                Add to Bag
              </button>
            </div>
          </div>
        </article>

        {relatedProducts.length > 0 && (
          <div className="mt-16 pt-12 border-t border-[#E9DED3]">
            <h2 className="font-serif text-[30px] sm:text-[34px] font-normal text-[#493D36] mb-8">
              More Seasonal Arrangements
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6">
              {relatedProducts.map((item) => (
                <article key={item.id} className="group flex flex-col">
                  <button
                    type="button"
                    onClick={() => onSelectRelated(item)}
                    className="block w-full aspect-square overflow-hidden bg-[#E9DED3]/50 border border-[#E9DED3] mb-3 text-left"
                    aria-label={`View ${item.name}`}
                  >
                    <EditorialImage
                      src={item.imageSrc}
                      alt={item.imageAlt}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </button>
                  <h3 className="font-serif text-[20px] font-normal text-[#493D36] mb-1">
                    {item.name}
                  </h3>
                  <span className="text-[14px] font-medium tabular-nums text-[#493D36]/80">
                    {formatProductPrice(item.pricePhp)}
                  </span>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
