import { useEffect, useState } from 'react';
import { Check, Share2, X } from 'lucide-react';
import { formatProductPrice } from '../data/sampleStorefrontData';
import type { BranchInfo, Product } from '../types/storefront';
import { EditorialImage } from './EditorialImage';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface ProductDetailModalProps {
  product: Product | null;
  selectedBranch: BranchInfo;
  onClose: () => void;
  onAddToBag: (product: Product) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToBag,
}: ProductDetailModalProps) {
  const [copied, setCopied] = useState(false);

  useBodyScrollLock(Boolean(product));

  useEffect(() => {
    setCopied(false);
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) return null;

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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-10 bg-[#493D36]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[920px] max-h-[90dvh] overflow-y-auto bg-[#F7F4EF] border border-[#E9DED3] grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-3 right-3 md:top-4 md:right-4 z-10 inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#2C241E]/35 backdrop-blur-md border border-white/25 text-white/95 hover:bg-[#2C241E]/55 active:scale-95 md:rounded-none md:bg-transparent md:backdrop-blur-none md:border-transparent md:text-[#493D36]/70 md:hover:bg-transparent md:hover:text-[#493D36] transition-all"
        >
          <X className="w-4 h-4 md:w-[18px] md:h-[18px] stroke-[1.5]" aria-hidden="true" />
        </button>

        {/* Left Image */}
        <div className="md:col-span-6 aspect-square md:aspect-auto md:min-h-[420px] bg-[#E9DED3]/40">
          <EditorialImage
            src={product.imageSrc}
            alt={product.imageAlt}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Right Details */}
        <div className="md:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 md:pr-10 mb-2">
              <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68]">
                Batangas Floral Studio
              </p>
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 text-[11px] tracking-[0.14em] uppercase text-[#493D36]/75 hover:text-[#493D36] border-b border-[#493D36]/30 pb-0.5"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#777C68]" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" aria-hidden="true" />
                    <span>Share Link</span>
                  </>
                )}
              </button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5 sm:gap-4 mb-5">
              <h2
                id="product-modal-title"
                className="font-serif text-[28px] sm:text-[36px] font-normal leading-[1.12] text-[#493D36] min-w-0"
              >
                {product.name}
              </h2>
              <p className="shrink-0 text-[17px] sm:text-[19px] font-medium tabular-nums text-[#493D36] sm:text-right whitespace-nowrap">
                {formatProductPrice(product.pricePhp)}
              </p>
            </div>

            <p className="text-[15px] sm:text-[16px] leading-[1.7] text-[#493D36]/80 mb-6">
              {product.fullDescription}
            </p>

            <dl className="border-t border-[#E9DED3] divide-y divide-[#E9DED3] text-[14px]">
              <div className="py-3">
                <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                  Botanical Stems
                </dt>
                <dd className="text-[#493D36]/85">{product.stemsNote}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                  Presentation
                </dt>
                <dd className="text-[#493D36]/85">{product.wrappingNote}</dd>
              </div>
              <div className="py-3">
                <dt className="text-[12px] tracking-[0.12em] uppercase text-[#777C68] mb-1">
                  Dimensions
                </dt>
                <dd className="text-[#493D36]/85">{product.dimensionsNote}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => onAddToBag(product)}
              className="w-full py-3.5 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
            >
              Add to Bag
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
