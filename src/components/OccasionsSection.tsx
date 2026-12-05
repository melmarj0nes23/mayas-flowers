import type { OccasionCategory, OccasionSlug } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface OccasionsSectionProps {
  occasions: OccasionCategory[];
  loading?: boolean;
  onSelectOccasion: (occasion: OccasionSlug) => void;
}

const LANDING_OCCASION_ORDER: readonly OccasionSlug[] = [
  'birthday',
  'anniversary',
  'wedding',
  'just-because',
];

export function OccasionsSection({
  occasions,
  loading = false,
  onSelectOccasion,
}: OccasionsSectionProps) {
  const orderedLandingOccasions = LANDING_OCCASION_ORDER.map((id) =>
    occasions.find((occasion) => occasion.id === id)
  ).filter((occasion): occasion is OccasionCategory => Boolean(occasion));

  const landingOccasions =
    orderedLandingOccasions.length > 0
      ? orderedLandingOccasions
      : occasions.filter((occasion) => occasion.id !== 'sympathy').slice(0, 4);

  return (
    <section
      id="occasions-section"
      aria-labelledby="occasions-heading"
      className="bg-[#F7F4EF] scroll-mt-[69px] lg:scroll-mt-[118px] min-h-[calc(100dvh-69px)] lg:min-h-[calc(100dvh-118px)] flex flex-col py-6 sm:py-8 lg:py-8"
    >
      <div className="flex-1 flex flex-col w-full max-w-[1520px] mx-auto px-0 sm:px-8 lg:px-12 xl:px-16">
        <div className="px-5 sm:px-0 shrink-0 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4 mb-4 sm:mb-5 lg:mb-6 text-center sm:text-left">
          <div>
            <h2
              id="occasions-heading"
              className="font-serif text-[34px] sm:text-[42px] lg:text-[46px] font-normal leading-[1.12] text-[#493D36]"
            >
              Shop by Occasion
            </h2>
          </div>
          <p className="text-[14px] sm:text-[15px] leading-[1.6] tracking-[0.02em] text-[#493D36]/70 max-w-sm mx-auto sm:mx-0">
            Curated botanical compositions for every milestone and quiet gesture.
          </p>
        </div>

        {/* Full-viewport tall editorial grid: 2x2 on mobile/tablet, 4x1 on desktop with uniform 3px mobile edge & inner seams */}
        <div className="px-[3px] sm:px-0 flex-1 grid grid-cols-2 grid-rows-2 lg:grid-cols-4 lg:grid-rows-1 gap-[3px] sm:gap-1.5 lg:gap-1.5">
          {loading
            ? [1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  aria-hidden="true"
                  className="w-full h-full min-h-[210px] sm:min-h-[260px] lg:min-h-[420px] bg-[#E9DED3]/60 animate-pulse"
                />
              ))
            : landingOccasions.map((occasion) => (
                <button
                  key={occasion.id}
                  type="button"
                  onClick={() => onSelectOccasion(occasion.id)}
                  className="group relative w-full h-full min-h-[210px] sm:min-h-[260px] lg:min-h-[420px] text-left overflow-hidden bg-[#E9DED3] focus-visible:outline-[#493D36]"
                >
                  <EditorialImage
                    src={occasion.imageSrc}
                    alt={occasion.imageAlt}
                    loading="lazy"
                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out ${occasion.cropClassName}`}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#493D36]/75 via-[#493D36]/15 to-transparent transition-opacity duration-300 group-hover:from-[#493D36]/80"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-6 flex items-end justify-between gap-2">
                    <span className="font-serif text-[20px] sm:text-[26px] lg:text-[30px] font-normal text-[#FFFFFF] tracking-[0.01em] leading-tight">
                      {occasion.title}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden sm:inline-block text-[12px] tracking-[0.14em] uppercase text-[#F7F4EF]/90 opacity-0 translate-y-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-y-0 shrink-0"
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
