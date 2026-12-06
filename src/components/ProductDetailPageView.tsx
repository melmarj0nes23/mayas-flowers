import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { BouquetSize, BranchInfo, Product } from '../types/storefront';
import {
  BOUQUET_SIZE_OPTIONS,
  DEFAULT_BOUQUET_SIZE,
} from '../utils/inquiryOptions';
import { EditorialImage } from './EditorialImage';

interface ProductDetailPageViewProps {
  product: Product | null;
  relatedProducts: Product[];
  selectedBranch: BranchInfo;
  catalogLoaded: boolean;
  onBackToShop: () => void;
  onAddToBag: (product: Product, size: BouquetSize) => void;
  onSelectRelated: (product: Product) => void;
}

export function ProductDetailPageView({
  product,
  relatedProducts,
  catalogLoaded,
  onBackToShop,
  onAddToBag,
  onSelectRelated,
}: ProductDetailPageViewProps) {
  const [selectedSize, setSelectedSize] = useState<BouquetSize>(
    DEFAULT_BOUQUET_SIZE
  );

  useEffect(() => {
    setSelectedSize(DEFAULT_BOUQUET_SIZE);
  }, [product?.id]);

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

  return (
    <section className="bg-[#F7F4EF] pt-6 pb-14 sm:pt-8 sm:pb-16 lg:pt-10 lg:pb-20">
      <div className="max-w-[1520px] mx-auto px-0 sm:px-8 lg:px-12 xl:px-16">
        <div className="px-5 sm:px-0 mb-5 sm:mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToShop}
            className="inline-flex items-center gap-2 text-[13px] tracking-[0.14em] uppercase text-[#493D36]/75 hover:text-[#493D36] transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.5]" aria-hidden="true" />
            <span>Back to Shop Flowers</span>
          </button>
        </div>

        <div className="px-5 sm:px-0">
          <article className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start bg-white border border-[#E9DED3] p-5 sm:p-8 lg:p-10">
            <div className="lg:col-span-6 aspect-square lg:aspect-auto lg:flex lg:items-start lg:justify-center bg-[#E9DED3]/40 lg:bg-transparent overflow-hidden border border-[#E9DED3] lg:border-0">
              <EditorialImage
                src={product.imageSrc}
                alt={product.imageAlt}
                className="w-full h-full object-cover lg:block lg:w-auto lg:max-w-full lg:h-auto lg:max-h-[82dvh] lg:border lg:border-[#E9DED3]"
              />
            </div>

            <div className="lg:col-span-6 flex flex-col justify-between gap-6">
              <div>
                <div className="mb-5">
                  <h1 className="font-serif text-[32px] sm:text-[44px] font-normal leading-[1.1] text-[#493D36]">
                    {product.name}
                  </h1>
                  <p className="mt-2.5 text-[12px] tracking-[0.16em] uppercase text-[#777C68]">
                    Seasonal pricing · Crafted to order
                  </p>
                </div>

                <p className="text-[16px] leading-[1.75] text-[#493D36]/80 mb-7">
                  {product.fullDescription}
                </p>

                <dl className="border-t border-[#E9DED3] divide-y divide-[#E9DED3] text-[14px]">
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

              <div className="space-y-4 pt-3 border-t border-[#E9DED3]">
                <div>
                  <p className="text-[11px] tracking-[0.16em] uppercase text-[#777C68] mb-2">
                    Select Arrangement Scale
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Arrangement size"
                    className="grid grid-cols-3 gap-2.5"
                  >
                    {BOUQUET_SIZE_OPTIONS.map((option) => {
                      const active = selectedSize === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setSelectedSize(option.value)}
                          className={`px-3 py-3 border text-center transition-colors ${
                            active
                              ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                              : 'bg-[#F7F4EF] text-[#493D36] border-[#E9DED3] hover:border-[#493D36]'
                          }`}
                        >
                          <span className="block text-[12px] tracking-[0.14em] uppercase font-medium">
                            {option.label}
                          </span>
                          <span
                            className={`block text-[11px] mt-0.5 ${
                              active ? 'text-[#F7F4EF]/75' : 'text-[#6A5E56]'
                            }`}
                          >
                            {option.caption}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onAddToBag(product, selectedSize)}
                  className="w-full py-4 px-6 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
                >
                  Request Quote
                </button>
              </div>
            </div>
          </article>
        </div>

        {relatedProducts.length > 0 && (
          <div className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E9DED3]">
            <h2 className="px-5 sm:px-0 font-serif text-[30px] sm:text-[34px] font-normal text-[#493D36] mb-6 sm:mb-8">
              More Seasonal Arrangements
            </h2>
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
