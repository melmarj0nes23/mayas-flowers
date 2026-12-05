import { formatProductPrice } from '../data/sampleStorefrontData';
import type { Product } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface BestSellersSectionProps {
  products: Product[];
  onViewProduct: (product: Product) => void;
  heading?: string;
}

export function BestSellersSection({
  products,
  onViewProduct,
  heading = 'Our Best Sellers',
}: BestSellersSectionProps) {
  return (
    <section
      id="best-sellers-section"
      aria-labelledby="best-sellers-heading"
      className="bg-[#F7F4EF] pb-16 sm:pb-20 lg:pb-24 border-t border-[#E9DED3]/70"
    >
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16 pt-12 sm:pt-16 lg:pt-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10 text-center sm:text-left">
          <h2
            id="best-sellers-heading"
            className="font-serif text-[34px] sm:text-[42px] lg:text-[46px] font-normal leading-[1.14] text-[#493D36]"
          >
            {heading}
          </h2>
          <p className="text-[14px] sm:text-[15px] leading-[1.6] tracking-[0.02em] text-[#493D36]/70">
            Signature arrangements crafted daily in our Batangas studios.
          </p>
        </div>

        {/* 2 columns on mobile, 3 on tablet, 4 on desktop */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-1 gap-y-7 sm:gap-x-1.5 sm:gap-y-9 lg:gap-x-1.5">
          {products.map((product) => {
            const hasPrice =
              typeof product.pricePhp === 'number' &&
              Number.isFinite(product.pricePhp) &&
              product.pricePhp > 0;

            return (
              <article key={product.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onViewProduct(product)}
                  className="block w-full aspect-square overflow-hidden bg-[#E9DED3]/50 border border-[#E9DED3] mb-3.5 text-left"
                  aria-label={`View ${product.name}`}
                >
                  <EditorialImage
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>

                <div className="flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="font-serif text-[19px] sm:text-[23px] lg:text-[25px] font-normal leading-[1.2] text-[#493D36] mb-1.5">
                      {product.name}
                    </h3>
                    <p className="text-[13px] sm:text-[15px] leading-[1.55] sm:leading-[1.6] text-[#493D36]/75 mb-3 line-clamp-2">
                      {product.shortDescription}
                    </p>
                  </div>

                  <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    {hasPrice && (
                      <span className="text-[15px] sm:text-[16px] font-medium tabular-nums text-[#493D36]">
                        {formatProductPrice(product.pricePhp)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewProduct(product)}
                      className="self-start sm:self-auto text-[13px] tracking-[0.1em] uppercase text-[#493D36] border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap"
                    >
                      View Product
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
