import { BRAND_STORY_MEDIA } from '../data/sampleStorefrontData';
import { EditorialImage } from './EditorialImage';

interface BrandStorySectionProps {
  onAboutClick: () => void;
}

export function BrandStorySection({ onAboutClick }: BrandStorySectionProps) {
  return (
    <section
      id="brand-story-section"
      aria-labelledby="brand-story-heading"
      className="bg-[#E9DED3]/45 border-t border-[#E9DED3] py-16 sm:py-22 lg:py-28"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          {/* Editorial Floral Photograph */}
          <div className="lg:col-span-7">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9DED3] border border-[#C9AFA3]/35">
              <EditorialImage
                src={BRAND_STORY_MEDIA.imageSrc}
                alt={BRAND_STORY_MEDIA.imageAlt}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Editorial Brand Copy */}
          <div className="lg:col-span-5 max-w-lg">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-4">
              Our Craft
            </p>
            <h2
              id="brand-story-heading"
              className="font-serif text-[36px] sm:text-[42px] lg:text-[48px] font-normal leading-[1.12] text-[#493D36] mb-5"
            >
              A Little More Meaning in Every Bloom.
            </h2>
            <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80 mb-8">
              Every bouquet is thoughtfully prepared to make someone feel special.
            </p>
            <button
              type="button"
              onClick={onAboutClick}
              className="inline-flex items-center text-[13px] tracking-[0.15em] uppercase text-[#493D36] border-b border-[#493D36] pb-1 hover:text-[#777C68] hover:border-[#777C68] transition-colors whitespace-nowrap"
            >
              About Us
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
