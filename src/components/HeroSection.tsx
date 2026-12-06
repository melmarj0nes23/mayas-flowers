import { DEFAULT_LANDING_CONTENT } from '../data/sampleStorefrontData';
import type { HeroContent } from '../types/storefront';
import { EditorialImage } from './EditorialImage';

interface HeroSectionProps {
  content?: HeroContent | null;
  loading?: boolean;
  onShopCollection: () => void;
}

export function HeroSection({
  content,
  loading = false,
  onShopCollection,
}: HeroSectionProps) {
  if (loading || !content) {
    return (
      <section
        aria-label="Loading featured seasonal bouquet"
        className="relative w-full bg-[#F7F4EF] overflow-hidden"
      >
        <div className="lg:hidden flex flex-col min-h-[min(calc(100dvh-69px),780px)] sm:min-h-[min(calc(100dvh-69px),880px)]">
          <div className="flex-1 min-h-[min(44svh,380px)] max-h-[500px] sm:min-h-[min(50svh,460px)] sm:max-h-[560px] w-full bg-[#E9DED3]/65 animate-pulse" />
          <div className="shrink-0 bg-[#F7F4EF] px-4 sm:px-10 py-7 sm:py-12 border-b border-[#E9DED3]/70">
            <div className="max-w-xl mx-auto sm:mx-0 space-y-4">
              <div className="h-3 w-36 bg-[#E9DED3]/70 animate-pulse mx-auto sm:mx-0" />
              <div className="h-10 w-64 sm:w-80 bg-[#E9DED3]/70 animate-pulse mx-auto sm:mx-0" />
              <div className="h-4 w-56 sm:w-72 bg-[#E9DED3]/60 animate-pulse mx-auto sm:mx-0" />
              <div className="h-12 w-48 bg-[#E9DED3]/80 animate-pulse mx-auto sm:mx-0" />
            </div>
          </div>
        </div>
        <div className="hidden lg:flex relative w-full min-h-[clamp(560px,calc(100dvh-118px),860px)] items-center bg-[#E9DED3]/45 animate-pulse" />
      </section>
    );
  }

  const resolvedContent = content ?? DEFAULT_LANDING_CONTENT.hero;

  return (
    <section
      aria-label="Featured seasonal bouquet"
      className="relative w-full bg-[#E9DED3]/45 overflow-hidden"
    >
      {/* Mobile & Tablet Layout: Full-Viewport Editorial Showcase capped safely for tall viewports & crawlers */}
      <div className="lg:hidden flex flex-col min-h-[min(calc(100dvh-69px),780px)] sm:min-h-[min(calc(100dvh-69px),880px)]">
        <div className="relative flex-1 min-h-[min(44svh,380px)] max-h-[500px] sm:min-h-[min(50svh,460px)] sm:max-h-[560px] w-full bg-[#E9DED3] overflow-hidden">
          <EditorialImage
            src={resolvedContent.imageSrc}
            alt={resolvedContent.imageAlt}
            className="absolute inset-0 w-full h-full object-cover object-[72%_52%]"
          />
        </div>

        <div className="shrink-0 bg-[#F7F4EF] px-4 sm:px-10 py-7 sm:py-12 border-b border-[#E9DED3]/70">
          <div className="max-w-xl mx-auto sm:mx-0 text-center sm:text-left">
            <p className="text-[12px] sm:text-[13px] tracking-[0.2em] uppercase text-[#777C68] mb-3 sm:mb-4">
              {content.eyebrow}
            </p>
            <h1 className="font-serif text-[34px] sm:text-[50px] font-normal leading-[1.08] tracking-[-0.01em] text-[#493D36] mb-4">
              {content.headline}
            </h1>
            <p className="text-[15px] sm:text-[17px] leading-[1.7] text-[#493D36]/80 mb-6 sm:mb-8 max-w-md mx-auto sm:mx-0">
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

      {/* Desktop Layout: Full-Viewport Editorial Canvas capped safely for tall viewports & crawlers */}
      <div className="hidden lg:flex relative w-full min-h-[clamp(560px,calc(100dvh-118px),860px)] items-center">
        <div className="absolute inset-0">
          <EditorialImage
            src={content.imageSrc}
            alt={content.imageAlt}
            className="w-full h-full object-cover object-[66%_50%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#F7F4EF]/94 via-[#F7F4EF]/60 to-transparent w-[62%] xl:w-[52%]"
          />
        </div>

        <div className="relative z-10 w-full max-w-[1520px] mx-auto px-12 xl:px-16 py-16 flex items-center">
          <div className="max-w-[540px]">
            <p className="text-[12px] tracking-[0.22em] uppercase text-[#777C68] mb-5">
              {content.eyebrow}
            </p>
            <h1 className="font-serif text-[58px] xl:text-[68px] 2xl:text-[74px] font-normal leading-[1.05] tracking-[-0.01em] text-[#493D36] mb-5">
              {content.headline}
            </h1>
            <p className="text-[17px] xl:text-[18px] leading-[1.75] text-[#493D36]/85 mb-9 max-w-[440px]">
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
