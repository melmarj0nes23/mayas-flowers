import { DEFAULT_LANDING_CONTENT } from '../data/sampleStorefrontData';
import type { OurCraftContent } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface BrandStorySectionProps {
  content?: OurCraftContent | null;
  loading?: boolean;
  onAboutClick: () => void;
}

export function BrandStorySection({
  content,
  loading = false,
  onAboutClick,
}: BrandStorySectionProps) {
  if (loading || !content) {
    return (
      <section
        id="brand-story-section"
        aria-label="Loading brand story"
        className="bg-[#E9DED3]/45 border-t border-[#E9DED3] py-16 sm:py-22 lg:py-28"
      >
        <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
            <div className="lg:col-span-7">
              <div className="aspect-[4/3] w-full bg-[#E9DED3]/80 animate-pulse border border-[#C9AFA3]/35" />
            </div>
            <div className="lg:col-span-5 max-w-lg mx-auto sm:mx-0 space-y-4 w-full">
              <div className="h-3 w-24 bg-[#E9DED3]/80 animate-pulse mx-auto sm:mx-0" />
              <div className="h-10 w-3/4 bg-[#E9DED3]/80 animate-pulse mx-auto sm:mx-0" />
              <div className="h-16 w-full bg-[#E9DED3]/65 animate-pulse" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  const resolvedContent = content ?? DEFAULT_LANDING_CONTENT.ourCraft;

  return (
    <section
      id="brand-story-section"
      aria-labelledby="brand-story-heading"
      className="bg-[#E9DED3]/45 border-t border-[#E9DED3] py-16 sm:py-22 lg:py-28"
    >
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Editorial Floral Photograph */}
          <div className="lg:col-span-7">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9DED3] border border-[#C9AFA3]/35">
              <EditorialImage
                src={resolvedContent.imageSrc}
                alt={resolvedContent.imageAlt}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Editorial Brand Copy */}
          <div className="lg:col-span-5 max-w-lg mx-auto sm:mx-0 text-center sm:text-left">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-4">
              {content.eyebrow}
            </p>
            <h2
              id="brand-story-heading"
              className="font-serif text-[36px] sm:text-[42px] lg:text-[48px] font-normal leading-[1.12] text-[#493D36] mb-5"
            >
              {content.headline}
            </h2>
            <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80 mb-8">
              {content.description}
            </p>
            <button
              type="button"
              onClick={onAboutClick}
              className="inline-flex items-center text-[13px] tracking-[0.15em] uppercase text-[#493D36] border-b border-[#493D36] pb-1 hover:text-[#777C68] hover:border-[#777C68] transition-colors whitespace-nowrap"
            >
              {content.ctaLabel}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
