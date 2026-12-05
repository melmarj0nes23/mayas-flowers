import { DEFAULT_LANDING_CONTENT } from '../data/sampleStorefrontData';
import type { HeroContent } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface HeroSectionProps {
  content?: HeroContent;
  onShopCollection: () => void;
}

export function HeroSection({
  content = DEFAULT_LANDING_CONTENT.hero,
  onShopCollection,
}: HeroSectionProps) {
  return (
    <section
      aria-label="Featured seasonal bouquet"
      className="relative w-full bg-[#E9DED3]/45 overflow-hidden"
    >
      {/* Mobile & Tablet Layout: Dominant Photographic Showcase + Spacious Editorial Copy */}
      <div className="lg:hidden flex flex-col">
        <div className="relative w-full aspect-[4/3] sm:aspect-[16/9] md:aspect-[2/1] bg-[#E9DED3]">
          <EditorialImage
            src={content.imageSrc}
            alt={content.imageAlt}
            className="w-full h-full object-cover object-[72%_52%]"
          />
        </div>

        <div className="bg-[#F7F4EF] px-5 sm:px-10 py-10 sm:py-14 border-b border-[#E9DED3]/70">
          <div className="max-w-xl mx-auto sm:mx-0 text-center sm:text-left">
            <p className="text-[12px] sm:text-[13px] tracking-[0.2em] uppercase text-[#777C68] mb-3 sm:mb-4">
              {content.eyebrow}
            </p>
            <h1 className="font-serif text-[38px] sm:text-[50px] font-normal leading-[1.08] tracking-[-0.01em] text-[#493D36] mb-4">
              {content.headline}
            </h1>
            <p className="text-[15px] sm:text-[17px] leading-[1.7] text-[#493D36]/80 mb-7 sm:mb-8 max-w-md mx-auto sm:mx-0">
              {content.subheadline}
            </p>
            <button
              type="button"
              onClick={onShopCollection}
              className="inline-flex items-center justify-center px-8 py-3.5 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors duration-200 whitespace-nowrap"
            >
              {content.ctaLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Layout: Full Editorial Canvas with Bouquet Dominant on Warm Neutral Ground */}
      <div className="hidden lg:block relative w-full min-h-[600px] xl:min-h-[680px]">
        <div className="absolute inset-0">
          <EditorialImage
            src={content.imageSrc}
            alt={content.imageAlt}
            className="w-full h-full object-cover object-[65%_50%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#F7F4EF]/92 via-[#F7F4EF]/55 to-transparent w-[66%] xl:w-[56%]"
          />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-12 min-h-[600px] xl:min-h-[680px] flex items-center">
          <div className="max-w-[500px] py-16">
            <p className="text-[12px] tracking-[0.22em] uppercase text-[#777C68] mb-5">
              {content.eyebrow}
            </p>
            <h1 className="font-serif text-[56px] xl:text-[66px] font-normal leading-[1.06] tracking-[-0.01em] text-[#493D36] mb-5">
              {content.headline}
            </h1>
            <p className="text-[17px] leading-[1.75] text-[#493D36]/85 mb-9 max-w-[400px]">
              {content.subheadline}
            </p>
            <button
              type="button"
              onClick={onShopCollection}
              className="inline-flex items-center justify-center px-9 py-4 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.16em] uppercase font-medium hover:bg-[#3A302A] transition-colors duration-200 whitespace-nowrap"
            >
              {content.ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
