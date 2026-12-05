import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { BRAND_STORY_MEDIA, formatPhp } from '../data/sampleStorefrontData';
import type {
  BranchInfo,
  OccasionCategory,
  OccasionSlug,
  Product,
} from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface ShopCollectionViewProps {
  products: Product[];
  occasions: OccasionCategory[];
  selectedOccasion: OccasionSlug | 'all';
  selectedBranch: BranchInfo;
  onSelectOccasion: (occasion: OccasionSlug | 'all') => void;
  onViewProduct: (product: Product) => void;
}

export function ShopCollectionView({
  products,
  occasions,
  selectedOccasion,
  selectedBranch,
  onSelectOccasion,
  onViewProduct,
}: ShopCollectionViewProps) {
  const filteredProducts =
    selectedOccasion === 'all'
      ? products
      : products.filter((p) => p.occasions.includes(selectedOccasion));

  return (
    <section className="bg-[#F7F4EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="border-b border-[#E9DED3] pb-10 mb-12 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              Curated Collection · {selectedBranch.name}
            </p>
            <h1 className="font-serif text-[42px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36]">
              Shop Flowers
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Filter collection by occasion"
            className="flex flex-nowrap items-center gap-2 sm:gap-3 overflow-x-auto max-w-full pb-1 -mx-5 px-5 sm:mx-0 sm:px-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedOccasion === 'all'}
              onClick={() => onSelectOccasion('all')}
              className={`px-4 py-2 text-[13px] tracking-[0.11em] uppercase border transition-colors whitespace-nowrap shrink-0 ${
                selectedOccasion === 'all'
                  ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                  : 'bg-transparent text-[#493D36]/80 border-[#E9DED3] hover:border-[#493D36]'
              }`}
            >
              All Blooms
            </button>
            {occasions.map((occasion) => {
              const active = selectedOccasion === occasion.id;
              return (
                <button
                  key={occasion.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectOccasion(occasion.id)}
                  className={`px-4 py-2 text-[13px] tracking-[0.11em] uppercase border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
                      : 'bg-transparent text-[#493D36]/80 border-[#E9DED3] hover:border-[#493D36]'
                  }`}
                >
                  {occasion.title}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6 sm:gap-y-12 lg:gap-x-7">
          {filteredProducts.map((product) => (
            <article key={product.id} className="group flex flex-col">
              <button
                type="button"
                onClick={() => onViewProduct(product)}
                className="block w-full aspect-square overflow-hidden bg-[#E9DED3]/50 border border-[#E9DED3] mb-4 text-left"
                aria-label={`View ${product.name}`}
              >
                <EditorialImage
                  src={product.imageSrc}
                  alt={product.imageAlt}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              </button>

              <div className="flex flex-col flex-1 justify-between">
                <div>
                  <h2 className="font-serif text-[21px] sm:text-[25px] font-normal leading-[1.2] text-[#493D36] mb-1.5">
                    {product.name}
                  </h2>
                  <p className="text-[14px] sm:text-[15px] leading-[1.6] text-[#493D36]/75 mb-3">
                    {product.shortDescription}
                  </p>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-[15px] sm:text-[16px] font-medium tabular-nums text-[#493D36]">
                    {formatPhp(product.pricePhp)}
                  </span>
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
          ))}
        </div>
      </div>
    </section>
  );
}

interface OccasionsPageViewProps {
  occasions: OccasionCategory[];
  onExploreOccasion: (occasion: OccasionSlug) => void;
}

export function OccasionsPageView({
  occasions,
  onExploreOccasion,
}: OccasionsPageViewProps) {
  return (
    <section className="bg-[#F7F4EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl mb-12 lg:mb-16">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Seasonal Curations
          </p>
          <h1 className="font-serif text-[42px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-4">
            Flowers for Every Occasion
          </h1>
          <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80">
            Whether celebrating a milestone in Calaca or sending quiet encouragement across Lemery, each arrangement is composed with intention.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {occasions.map((occasion) => (
            <div
              key={occasion.id}
              className="group grid grid-cols-1 sm:grid-cols-12 border border-[#E9DED3] bg-[#FFFFFF]/60 overflow-hidden"
            >
              <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto overflow-hidden bg-[#E9DED3]">
                <EditorialImage
                  src={occasion.imageSrc}
                  alt={occasion.imageAlt}
                  className={`w-full h-full object-cover transition-transform duration-500 ${occasion.cropClassName}`}
                />
              </div>
              <div className="sm:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <h2 className="font-serif text-[30px] sm:text-[32px] font-normal text-[#493D36] mb-2">
                    {occasion.title}
                  </h2>
                  <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
                    {occasion.subtitle}
                  </p>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => onExploreOccasion(occasion.id)}
                    className="inline-flex items-center text-[13px] tracking-[0.15em] uppercase text-[#493D36] border-b border-[#493D36] pb-1 hover:text-[#777C68] hover:border-[#777C68] transition-colors"
                  >
                    Explore {occasion.title}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

interface AboutUsViewProps {
  onShopClick: () => void;
}

export function AboutUsView({ onShopClick }: AboutUsViewProps) {
  return (
    <section className="bg-[#F7F4EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              About Maya&apos;s Flower Shop
            </p>
            <h1 className="font-serif text-[42px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-6">
              A Little More Meaning in Every Bloom.
            </h1>
            <div className="space-y-4 text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80 mb-8">
              <p>
                Founded in Batangas with a quiet dedication to natural beauty, Maya&apos;s Flower Shop pairs European floral minimalism with warm Filipino hospitality.
              </p>
              <p>
                From our two studios in Calaca and Lemery, our florists hand-select blush garden roses, crisp phalaenopsis orchids, and airy seasonal foliage each morning. Every bouquet is thoughtfully prepared to make someone feel special.
              </p>
            </div>
            <button
              type="button"
              onClick={onShopClick}
              className="inline-flex items-center justify-center px-8 py-3.5 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
            >
              SHOP OUR COLLECTION
            </button>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] overflow-hidden border border-[#E9DED3] bg-[#E9DED3]">
              <EditorialImage
                src={BRAND_STORY_MEDIA.imageSrc}
                alt={BRAND_STORY_MEDIA.imageAlt}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ContactViewProps {
  branches: BranchInfo[];
  selectedBranchId: string;
}

export function ContactView({ branches, selectedBranchId }: ContactViewProps) {
  return (
    <section className="bg-[#F7F4EF] py-16 sm:py-20 lg:py-24">
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl mb-12 lg:mb-16">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Visit Our Studios
          </p>
          <h1 className="font-serif text-[42px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-4">
            Batangas Floral Boutiques
          </h1>
          <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80">
            Reach our florists in Calaca or Lemery for custom arrangements, celebration florals, or studio pickup inquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
          {branches.map((branch) => {
            const isSelected = branch.id === selectedBranchId;
            return (
              <div
                key={branch.id}
                className={`p-8 sm:p-10 border transition-colors ${
                  isSelected
                    ? 'bg-[#FFFFFF] border-[#493D36]'
                    : 'bg-[#E9DED3]/35 border-[#E9DED3]'
                }`}
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-serif text-[32px] font-normal text-[#493D36]">
                    {branch.name}
                  </h2>
                  {isSelected && (
                    <span className="text-[12px] tracking-[0.15em] uppercase text-[#777C68]">
                      Active Branch
                    </span>
                  )}
                </div>

                <dl className="space-y-4 text-[15px] text-[#493D36]/80">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 stroke-[1.4] text-[#777C68] shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Address</dt>
                      <dd>{branch.address}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Clock className="w-4 h-4 stroke-[1.4] text-[#777C68] shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Hours</dt>
                      <dd>{branch.hours}</dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Phone className="w-4 h-4 stroke-[1.4] text-[#777C68] shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Phone</dt>
                      <dd className="tabular-nums">
                        <a
                          href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                          className="hover:text-[#777C68] transition-colors"
                        >
                          {branch.phone}
                        </a>
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Mail className="w-4 h-4 stroke-[1.4] text-[#777C68] shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Email</dt>
                      <dd>
                        <a
                          href={`mailto:${branch.email}`}
                          className="hover:text-[#777C68] transition-colors"
                        >
                          {branch.email}
                        </a>
                      </dd>
                    </div>
                  </div>
                </dl>

                <div className="mt-6 pt-6 border-t border-[#E9DED3] flex flex-col gap-3">
                  <p className="text-[14px] leading-[1.6] text-[#493D36]/75">
                    {branch.pickupNote}
                  </p>
                  <a
                    href={branch.facebookUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="self-start text-[13px] tracking-[0.12em] uppercase text-[#493D36] border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors"
                  >
                    Visit {branch.name} on Facebook
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
