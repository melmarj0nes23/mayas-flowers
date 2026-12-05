import type { OccasionCategory, OccasionSlug } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface OccasionsSectionProps {
  occasions: OccasionCategory[];
  onSelectOccasion: (occasion: OccasionSlug) => void;
}

export function OccasionsSection({
  occasions,
  onSelectOccasion,
}: OccasionsSectionProps) {
  return (
    <section
      id="occasions-section"
      aria-labelledby="occasions-heading"
      className="bg-[#F7F4EF] py-12 sm:py-16 lg:py-20"
    >
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10 text-center sm:text-left">
          <div>
            <h2
              id="occasions-heading"
              className="font-serif text-[34px] sm:text-[42px] lg:text-[46px] font-normal leading-[1.14] text-[#493D36]"
            >
              Shop by Occasion
            </h2>
          </div>
          <p className="text-[14px] sm:text-[15px] leading-[1.6] tracking-[0.02em] text-[#493D36]/70 max-w-sm mx-auto sm:mx-0">
            Curated botanical compositions for every milestone and quiet gesture.
          </p>
        </div>

        {/* 2 columns on mobile, 4 columns on desktop */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-7">
          {occasions.map((occasion) => (
            <button
              key={occasion.id}
              type="button"
              onClick={() => onSelectOccasion(occasion.id)}
              className="group relative text-left overflow-hidden bg-[#E9DED3] aspect-[3/4] focus-visible:outline-[#493D36]"
            >
              <EditorialImage
                src={occasion.imageSrc}
                alt={occasion.imageAlt}
                loading="lazy"
                className={`w-full h-full object-cover transition-transform duration-500 ease-out ${occasion.cropClassName}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#493D36]/75 via-[#493D36]/15 to-transparent transition-opacity duration-300 group-hover:from-[#493D36]/80"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-6 flex items-end justify-between">
                <span className="font-serif text-[20px] sm:text-[26px] lg:text-[28px] font-normal text-[#FFFFFF] tracking-[0.01em] leading-tight">
                  {occasion.title}
                </span>
                <span
                  aria-hidden="true"
                  className="hidden sm:inline-block text-[12px] tracking-[0.14em] uppercase text-[#F7F4EF]/90 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0"
                >
                  Explore
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
