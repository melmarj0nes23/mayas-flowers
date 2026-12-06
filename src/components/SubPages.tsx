import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useAppAuth } from '../auth/ClerkAuthContext';
import {
  BRAND_STORY_MEDIA,
  DEFAULT_LANDING_CONTENT,
} from '../data/sampleStorefrontData';
import type {
  BranchId,
  BranchInfo,
  OccasionCategory,
  OccasionSlug,
  OurCraftContent,
  Product,
} from '../types/storefront';
import { EditorialImage } from './EditorialImage';
import { TARGET_BUDGET_OPTIONS } from '../utils/inquiryOptions';
import {
  buildSubmittedInquiryNotes,
  getInquiryNotesTemplate,
  switchInquiryNotesTemplate,
  type InquiryFulfillmentOption,
} from '../utils/inquiryNotesTemplate';
import { getManilaScheduleInfo } from '../utils/studioSchedule';
import { normalizePhoneForUri } from '../utils/studioContactLinks';

interface ShopCollectionViewProps {
  products: Product[];
  occasions: OccasionCategory[];
  loading?: boolean;
  selectedOccasion: OccasionSlug | 'all';
  selectedBranch: BranchInfo;
  onSelectOccasion: (occasion: OccasionSlug | 'all') => void;
  onViewProduct: (product: Product) => void;
}

export function ShopCollectionView({
  products,
  occasions,
  loading = false,
  selectedOccasion,
  onSelectOccasion,
  onViewProduct,
}: ShopCollectionViewProps) {
  const [showStickyTabs, setShowStickyTabs] = useState(false);
  const topTabsSentinelRef = useRef<HTMLDivElement | null>(null);

  const activeOccasion: OccasionSlug =
    selectedOccasion !== 'all'
      ? selectedOccasion
      : occasions[0]?.id ?? 'celebrations';

  const activeOccasionCategory =
    occasions.find((occasion) => occasion.id === activeOccasion) ??
    occasions[0] ??
    null;

  const filteredProducts = products.filter((p) =>
    p.occasions.includes(activeOccasion)
  );

  const fallbackOccasion =
    occasions.find(
      (occasion) =>
        occasion.id !== activeOccasion &&
        products.some((p) => p.occasions.includes(occasion.id))
    ) ?? null;

  useEffect(() => {
    const sentinel = topTabsSentinelRef.current;
    if (!sentinel) return;

    const updateStickyState = () => {
      const headerOffset = window.innerWidth >= 1024 ? 118 : 69;
      const rect = sentinel.getBoundingClientRect();
      setShowStickyTabs(rect.bottom <= headerOffset);
    };

    updateStickyState();
    window.addEventListener('scroll', updateStickyState, { passive: true });
    window.addEventListener('resize', updateStickyState, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateStickyState);
      window.removeEventListener('resize', updateStickyState);
    };
  }, []);

  const renderMomentTabs = (compact = false) =>
    occasions.map((occasion) => {
      const active = activeOccasion === occasion.id;
      return (
        <button
          key={occasion.id}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onSelectOccasion(occasion.id)}
          className={`${
            compact
              ? 'px-3 sm:px-4 py-1.5 sm:py-2 text-[11.5px] sm:text-[13px]'
              : 'px-3.5 sm:px-4 py-2 text-[12px] sm:text-[13px]'
          } tracking-[0.11em] uppercase border transition-colors whitespace-nowrap shrink-0 ${
            active
              ? 'bg-[#493D36] text-[#F7F4EF] border-[#493D36]'
              : 'bg-transparent text-[#493D36]/80 border-[#E9DED3] hover:border-[#493D36] hover:text-[#493D36]'
          }`}
        >
          {occasion.title}
        </button>
      );
    });

  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 lg:pt-12 lg:pb-24">
      {/* Persistent Moments Bar (appears cleanly beneath Header once top tabs scroll out of view) */}
      <div
        aria-hidden={!showStickyTabs}
        className={`fixed top-[69px] lg:top-[118px] inset-x-0 z-20 bg-[#F7F4EF]/95 backdrop-blur-sm border-b border-[#E9DED3] transition-all duration-200 ${
          showStickyTabs
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <div className="max-w-[1520px] mx-auto px-3 sm:px-8 lg:px-12 xl:px-16 py-2.5 flex items-center justify-between gap-4">
          <span className="hidden lg:block font-serif text-[22px] font-normal text-[#493D36] leading-none whitespace-nowrap">
            {activeOccasionCategory?.title ?? 'Shop Flowers'}
          </span>
          <div
            role="tablist"
            aria-label="Filter collection by moment"
            className="flex flex-nowrap items-center gap-1.5 sm:gap-2.5 lg:gap-3 overflow-x-auto max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            {renderMomentTabs(true)}
          </div>
        </div>
      </div>

      <div className="max-w-[1520px] mx-auto px-0 sm:px-8 lg:px-12 xl:px-16">
        <div
          ref={topTabsSentinelRef}
          className="px-5 sm:px-0 border-b border-[#E9DED3] pb-6 sm:pb-8 mb-6 sm:mb-10 flex flex-col lg:flex-row lg:items-end justify-between gap-5 lg:gap-8"
        >
          <div className="min-w-0 flex-1">
            <h1 className="font-serif text-[36px] sm:text-[52px] font-normal leading-[1.08] text-[#493D36]">
              {activeOccasionCategory?.title ?? 'Shop Flowers'}
            </h1>
            {activeOccasionCategory?.subtitle && (
              <p className="mt-2 sm:mt-2.5 text-[14.5px] sm:text-[15.5px] leading-[1.6] text-[#493D36]/75">
                {activeOccasionCategory.subtitle}
              </p>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filter collection by moment"
            className="flex flex-nowrap items-center gap-2 sm:gap-3 overflow-x-auto max-w-full pb-1 -mx-5 px-5 sm:mx-0 sm:px-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden shrink-0"
          >
            {renderMomentTabs(false)}
          </div>
        </div>

        {loading ? (
          <div className="px-[3px] sm:px-0 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-[3px] gap-y-4 sm:gap-x-1 sm:gap-y-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((slot) => (
              <div key={slot} aria-hidden="true" className="flex flex-col">
                <div className="w-full aspect-square bg-[#E9DED3]/60 animate-pulse mb-2 sm:mb-2.5" />
                <div className="px-2 sm:px-1.5 space-y-2">
                  <div className="h-5 w-3/4 bg-[#E9DED3]/60 animate-pulse" />
                  <div className="h-3.5 w-full bg-[#E9DED3]/45 animate-pulse" />
                  <div className="h-3.5 w-5/6 bg-[#E9DED3]/40 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mx-5 sm:mx-0 py-16 px-6 text-center bg-[#FFFFFF]/60 border border-[#E9DED3]">
            <p className="font-serif text-[26px] font-normal text-[#493D36] mb-2">
              Arrangements Coming Soon
            </p>
            <p className="text-[15px] leading-[1.7] text-[#493D36]/75 max-w-md mx-auto mb-6">
              Our florists are curating seasonal stems for this category. Explore another moment or message our studio for a bespoke arrangement.
            </p>
            {fallbackOccasion && (
              <button
                type="button"
                onClick={() => onSelectOccasion(fallbackOccasion.id)}
                className="inline-flex items-center justify-center px-6 py-2.5 bg-[#493D36] text-[#F7F4EF] text-[12px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] transition-colors"
              >
                Explore {fallbackOccasion.title}
              </button>
            )}
          </div>
        ) : (
          <div
            key={activeOccasion}
            className="px-[3px] sm:px-0 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-[3px] gap-y-4 sm:gap-x-1 sm:gap-y-5"
          >
            {filteredProducts.map((product, index) => (
              <article key={product.id} className="group flex flex-col">
                <button
                  type="button"
                  onClick={() => onViewProduct(product)}
                  className="block w-full aspect-square overflow-hidden bg-[#E9DED3]/50 mb-2 sm:mb-2.5 text-left cursor-pointer"
                  aria-label={`View ${product.name}`}
                >
                  <EditorialImage
                    src={product.imageSrc}
                    alt={product.imageAlt}
                    loading={index < 4 ? 'eager' : 'lazy'}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>

                <div className="flex flex-col flex-1 px-2 sm:px-1.5">
                  <h2 className="font-serif text-[18px] sm:text-[22px] lg:text-[24px] font-normal leading-[1.18] text-[#493D36] mb-1">
                    <button
                      type="button"
                      onClick={() => onViewProduct(product)}
                      className="text-left hover:text-[#777C68] transition-colors cursor-pointer"
                    >
                      {product.name}
                    </button>
                  </h2>
                  <p className="text-[12.5px] sm:text-[14px] leading-[1.5] text-[#493D36]/75 line-clamp-3">
                    {product.shortDescription}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

interface OccasionsPageViewProps {
  occasions: OccasionCategory[];
  loading?: boolean;
  onExploreOccasion: (occasion: OccasionSlug) => void;
}

export function OccasionsPageView({
  occasions,
  loading = false,
  onExploreOccasion,
}: OccasionsPageViewProps) {
  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 lg:pt-12 lg:pb-24">
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="max-w-2xl mb-8 sm:mb-10 lg:mb-12">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Shop by the Moment
          </p>
          <h1 className="font-serif text-[36px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-4">
            Flowers for Every Moment
          </h1>
          <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80">
            From joyful celebrations and timeless weddings to serene sympathy tributes and sacred altar arrangements, each composition is crafted with intention in Batangas.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {loading
            ? [1, 2, 3, 4].map((slot) => (
                <div
                  key={slot}
                  aria-hidden="true"
                  className="h-[240px] bg-[#E9DED3]/55 border border-[#E9DED3] animate-pulse"
                />
              ))
            : occasions.map((occasion) => (
                <div
                  key={occasion.id}
                  className="group grid grid-cols-1 sm:grid-cols-12 border border-[#E9DED3] bg-[#FFFFFF]/60 overflow-hidden"
                >
                  <div className="sm:col-span-5 aspect-[4/3] sm:aspect-auto sm:min-h-[220px] overflow-hidden bg-[#E9DED3]">
                    <EditorialImage
                      src={occasion.imageSrc}
                      alt={occasion.imageAlt}
                      className={`w-full h-full object-cover transition-transform duration-500 ${occasion.cropClassName}`}
                    />
                  </div>
                  <div className="sm:col-span-7 p-5 sm:p-6 xl:p-8 flex flex-col justify-between gap-5">
                    <div>
                      <h2 className="font-serif text-[28px] sm:text-[30px] xl:text-[32px] font-normal text-[#493D36] mb-2">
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
  ourCraft?: OurCraftContent | null;
  loading?: boolean;
  onShopClick: () => void;
}

export function AboutUsView({
  ourCraft,
  loading = false,
  onShopClick,
}: AboutUsViewProps) {
  const resolvedCraft = ourCraft ?? DEFAULT_LANDING_CONTENT.ourCraft;

  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 lg:pt-12 lg:pb-24">
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <div className="lg:col-span-6">
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              About Maya&apos;s Flower Shop
            </p>
            <h1 className="font-serif text-[36px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-6">
              {loading
                ? 'A Little More Meaning in Every Bloom.'
                : resolvedCraft.headline || 'A Little More Meaning in Every Bloom.'}
            </h1>
            <div className="space-y-4 text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80 mb-8">
              <p>
                Founded in Batangas with a quiet dedication to natural beauty, Maya&apos;s Flower Shop pairs European floral minimalism with warm Filipino hospitality.
              </p>
              <p>
                From our two studios in Calaca and Lemery, our florists hand-select blush garden roses, crisp phalaenopsis orchids, and airy seasonal foliage each morning.{' '}
                {loading ? '' : resolvedCraft.description}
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
              {loading ? (
                <div className="w-full h-full bg-[#E9DED3]/70 animate-pulse" />
              ) : (
                <EditorialImage
                  src={resolvedCraft.imageSrc || BRAND_STORY_MEDIA.imageSrc}
                  alt={resolvedCraft.imageAlt || BRAND_STORY_MEDIA.imageAlt}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface ContactViewProps {
  branches: BranchInfo[];
  selectedBranchId: BranchId;
  defaultPhone?: string;
  onInquirySubmitted?: () => void;
}

const CONTACT_OCCASIONS = [
  'Bouquet Reservation',
  'Celebrations (Birthday / Anniversary)',
  'Wedding',
  'Sympathy',
  'Altars',
  'Custom / Event',
];

export function ContactView({
  branches,
  selectedBranchId,
  defaultPhone = '',
  onInquirySubmitted,
}: ContactViewProps) {
  const { user } = useAppAuth();
  const [branchId, setBranchId] = useState<BranchId>(selectedBranchId);
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(defaultPhone);
  const [fulfillmentOption, setFulfillmentOption] =
    useState<InquiryFulfillmentOption>('delivery');
  const [occasion, setOccasion] = useState('Bouquet Reservation');
  const [preferredDate, setPreferredDate] = useState('');
  const [targetBudget, setTargetBudget] = useState('');
  const [message, setMessage] = useState(() =>
    getInquiryNotesTemplate('delivery')
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    setBranchId(selectedBranchId);
  }, [selectedBranchId]);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.fullName || user.firstName || '');
      setEmail((prev) => prev || user.email || '');
    }
    if (defaultPhone) {
      setPhone((prev) => prev || defaultPhone);
    }
  }, [user, defaultPhone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedRef(null);

    const trimmedName = customerName.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const phoneDigits = trimmedPhone.replace(/\D/g, '');

    if (!trimmedName || phoneDigits.length < 7 || !message.trim()) {
      setSubmitError('Please provide your name, a valid mobile number, and message.');
      return;
    }
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setSubmitError('Please enter a valid email address or leave it blank.');
      return;
    }
    if (preferredDate && preferredDate < getManilaScheduleInfo().todayDateStr) {
      setSubmitError('Please select today or an upcoming preferred date.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branchId,
          customerName: customerName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          occasion,
          preferredDate,
          targetBudget,
          message: buildSubmittedInquiryNotes(fulfillmentOption, message),
        }),
      });
      const ct = response.headers.get('Content-Type') ?? '';
      if (!ct.toLowerCase().includes('application/json')) {
        throw new Error(
          'Studio inquiry submission requires Cloudflare Pages Functions.'
        );
      }
      const payload = (await response.json()) as {
        inquiryId?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || 'Unable to send studio inquiry.');
      }

      setSubmittedRef(payload.inquiryId?.slice(0, 8).toUpperCase() ?? 'SENT');
      setTargetBudget('');
      setMessage(getInquiryNotesTemplate(fulfillmentOption));
      onInquirySubmitted?.();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to send your inquiry right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const manilaSchedule = getManilaScheduleInfo();
  const activeBranch =
    branches.find((b) => b.id === branchId) ?? branches[0];
  const isTodaySelected =
    Boolean(preferredDate) && preferredDate === manilaSchedule.todayDateStr;
  const isTodayPastCutoff = isTodaySelected && manilaSchedule.isPastSameDayCutoff;

  return (
    <section className="bg-[#F7F4EF] pt-8 pb-16 sm:pt-10 sm:pb-20 lg:pt-12 lg:pb-24">
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="max-w-2xl mb-8 sm:mb-10 lg:mb-12">
          <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
            Visit Our Studios
          </p>
          <h1 className="font-serif text-[36px] sm:text-[52px] font-normal leading-[1.1] text-[#493D36] mb-4">
            Batangas Floral Boutiques
          </h1>
          <p className="text-[16px] lg:text-[17px] leading-[1.75] text-[#493D36]/80">
            Reach our florists in Calaca or Lemery for custom arrangements, celebration florals, or studio pickup inquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12 mb-16">
          {branches.map((branch) => {
            const isSelected = branch.id === selectedBranchId;
            return (
              <div
                key={branch.id}
                className={`p-6 sm:p-8 lg:p-10 border transition-colors ${
                  isSelected
                    ? 'bg-[#FFFFFF] border-[#493D36]'
                    : 'bg-[#E9DED3]/35 border-[#E9DED3]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
                  <h2 className="font-serif text-[28px] sm:text-[32px] font-normal text-[#493D36]">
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
                      <dd className="min-w-0">
                        <a
                          href={`mailto:${branch.email}`}
                          className="hover:text-[#777C68] transition-colors break-all"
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

        {/* Direct Studio Inquiry Form */}
        <div className="bg-white border border-[#E9DED3] p-6 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
            <div className="lg:col-span-5">
              <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
                Bespoke Requests
              </p>
              <h2 className="font-serif text-[32px] sm:text-[36px] font-normal leading-[1.15] text-[#493D36] mb-4">
                Send a Studio Inquiry
              </h2>
              <p className="text-[15px] leading-[1.7] text-[#493D36]/75">
                Message our Calaca or Lemery florists directly for custom bouquets, sympathy tributes, or same-day delivery confirmation.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4 text-sm">
              {submitError && (
                <div className="p-3 bg-[#FDF5F4] border border-[#E2B9B4] text-[#8F4A43]">
                  {submitError}
                </div>
              )}
              {submittedRef && (
                <div className="p-4 bg-[#F2F5EE] border border-[#C6CEBA] text-[#493D36] flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#777C68] shrink-0" />
                  <span>
                    Thank you! Your inquiry ({submittedRef}) has been logged with our studio team.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Studio Branch *
                  </label>
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value as BranchId)}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Fulfillment
                  </label>
                  <select
                    value={fulfillmentOption}
                    onChange={(e) => {
                      const next = e.target.value as InquiryFulfillmentOption;
                      setFulfillmentOption(next);
                      setMessage((prev) =>
                        switchInquiryNotesTemplate(prev, next)
                      );
                    }}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  >
                    <option value="delivery">Delivery</option>
                    <option value="pickup">Pickup</option>
                  </select>
                </div>
                <div className="min-w-0 sm:col-span-1 lg:col-span-2 xl:col-span-1">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Moment
                  </label>
                  <select
                    value={occasion}
                    onChange={(e) => setOccasion(e.target.value)}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  >
                    {CONTACT_OCCASIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Your Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full name"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="09XX XXX XXXX"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Preferred Date
                  </label>
                  <input
                    type="date"
                    min={manilaSchedule.todayDateStr}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="block w-full min-w-0 max-w-full appearance-none px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  />
                </div>
                <div className="min-w-0 sm:col-span-1 lg:col-span-2 xl:col-span-1">
                  <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                    Target Budget (Optional)
                  </label>
                  <select
                    value={targetBudget}
                    onChange={(e) => setTargetBudget(e.target.value)}
                    className="w-full min-w-0 max-w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36]"
                  >
                    <option value="">Flexible / Prefer not to say</option>
                    {TARGET_BUDGET_OPTIONS.map((range) => (
                      <option key={range} value={range}>
                        {range}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isTodayPastCutoff && activeBranch && (
                <div className="p-3.5 bg-[#FAF6EE] border border-[#D8C7B4] text-[13px] leading-[1.6] text-[#493D36]">
                  <p className="font-medium text-[#493D36] mb-0.5">
                    Past our 2:00 PM same-day cutoff (PHT)
                  </p>
                  <p className="text-[#493D36]/80">
                    For urgent arrangements today, call our {activeBranch.name} studio at{' '}
                    <a
                      href={`tel:${normalizePhoneForUri(activeBranch.phone)}`}
                      className="font-medium text-[#493D36] underline underline-offset-4 tabular-nums"
                    >
                      {activeBranch.phone}
                    </a>{' '}
                    or message us on Facebook to check ready-made stems.
                  </p>
                </div>
              )}

              {isTodaySelected && !manilaSchedule.isPastSameDayCutoff && (
                <p className="text-[12px] leading-[1.55] text-[#6A5E56]">
                  Same-day delivery and pickup are subject to daily flower availability and confirmation before 2:00 PM.
                </p>
              )}

              <div>
                <label className="block text-[11px] uppercase tracking-[0.16em] text-[#6A5E56] mb-1">
                  Delivery / Card Notes *
                </label>
                <textarea
                  rows={fulfillmentOption === 'delivery' ? 5 : 4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F7F4EF] border border-[#E9DED3] text-[#493D36] leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 bg-[#493D36] text-[#F7F4EF] text-[13px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] disabled:opacity-60 transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Sending...' : 'Send Inquiry to Studio'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
