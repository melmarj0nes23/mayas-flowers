import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Clock,
  Globe,
  MapPin,
  MessageCircle,
  MessageSquare,
  Phone,
  Truck,
  X,
} from 'lucide-react';
import type { BranchId, BranchInfo } from '../types/storefront';
import {
  buildGoogleMapsSearchUrl,
  buildMessengerAction,
  buildSmsHref,
  copyTextToClipboard,
  normalizePhoneForUri,
} from '../utils/studioContactLinks';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface StudioConciergeWidgetProps {
  branches: BranchInfo[];
  selectedBranch: BranchInfo | undefined;
  onSelectBranch: (branchId: BranchId) => void;
  isHomePage?: boolean;
  hidden?: boolean;
}

type FaqSectionId =
  | 'location'
  | 'hours'
  | 'delivery_payment'
  | 'contacts'
  | 'facebook';

export function StudioConciergeWidget({
  branches,
  selectedBranch,
  onSelectBranch,
  isHomePage = false,
  hidden = false,
}: StudioConciergeWidgetProps) {
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<FaqSectionId | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );
  const [scrolledPastHero, setScrolledPastHero] = useState(() => !isHomePage);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(max-width: 639px)');
    const handleChange = () => setIsMobileViewport(mediaQuery.matches);
    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isHomePage) {
      setScrolledPastHero(true);
      return;
    }

    const updateVisibility = () => {
      const threshold = Math.min(340, Math.round(window.innerHeight * 0.45));
      setScrolledPastHero(window.scrollY > threshold);
    };

    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, [isHomePage]);

  useBodyScrollLock(open && !hidden && isMobileViewport);

  useEffect(() => {
    if (hidden && open) {
      setOpen(false);
    }
  }, [hidden, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (hidden || !selectedBranch || branches.length === 0) {
    return null;
  }

  const quickGreeting = `Hello Maya's Flower Shop (${selectedBranch.name})! I have a quick inquiry.`;
  const normalizedActivePhone = normalizePhoneForUri(selectedBranch.phone);
  const smsHref = buildSmsHref(selectedBranch.phone, quickGreeting);
  const messengerAction = buildMessengerAction(
    selectedBranch.facebookUrl,
    quickGreeting
  );
  const otherBranches = branches.filter((b) => b.id !== selectedBranch.id);
  const hideOnMobileHero = isMobileViewport && isHomePage && !scrolledPastHero;

  const toggleSection = (id: FaqSectionId) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          className="hidden sm:block fixed inset-0 z-30 bg-transparent"
          onClick={() => setOpen(false)}
        />
      )}

      {open && (
        <section
          id="studio-concierge-panel"
          role="dialog"
          aria-modal={isMobileViewport || undefined}
          aria-label="Studio frequently asked information and contact options"
          className="fixed inset-0 z-50 w-full h-dvh max-h-dvh flex flex-col bg-[#F7F4EF] sm:inset-auto sm:bottom-6 sm:right-6 sm:z-40 sm:w-[376px] sm:h-auto sm:max-h-[min(80dvh,620px)] sm:border sm:border-[#E9DED3] sm:shadow-[0_22px_54px_-14px_rgba(73,61,54,0.28)]"
        >
          {/* Header */}
          <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:pt-4 sm:pb-3.5 bg-[#FFFFFF] border-b border-[#E9DED3]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#777C68]">
                  Studio Concierge
                </p>
                <h2 className="font-serif text-[25px] font-normal text-[#493D36] leading-tight mt-0.5">
                  Frequently Asked
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close studio concierge"
                className="inline-flex items-center justify-center w-9 h-9 -mr-1.5 -mt-1 text-[#493D36]/75 hover:text-[#493D36] transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <X className="w-4 h-4 stroke-[1.6]" aria-hidden="true" />
              </button>
            </div>

            {branches.length > 1 && (
              <div
                role="tablist"
                aria-label="Select Batangas studio branch"
                className="grid grid-cols-2 gap-1 bg-[#F7F4EF] border border-[#E9DED3] p-0.5 mt-3"
              >
                {branches.map((branch) => {
                  const isActive = branch.id === selectedBranch.id;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => onSelectBranch(branch.id)}
                      className={`py-1.5 px-2.5 text-[11px] uppercase tracking-[0.14em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#493D36] ${
                        isActive
                          ? 'bg-[#493D36] text-[#F7F4EF] font-medium'
                          : 'text-[#493D36]/75 hover:text-[#493D36]'
                      }`}
                    >
                      {branch.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* FAQ Accordion Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-1.5 divide-y divide-[#E9DED3]">
            {/* Location */}
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={expandedId === 'location'}
                onClick={() => toggleSection('location')}
                className="w-full flex items-center justify-between gap-3 py-1 text-left text-[#493D36] hover:text-[#777C68] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <MapPin
                    className="w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[12px] uppercase tracking-[0.14em] font-medium">
                    Location
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0 transition-transform duration-200 ${
                    expandedId === 'location' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {expandedId === 'location' && (
                <div className="pt-2.5 pl-6.5 pr-1 space-y-2.5 text-[13px] leading-[1.6] text-[#493D36]/85">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-[#777C68] mb-0.5">
                      {selectedBranch.name} Studio
                    </p>
                    <p>{selectedBranch.address}</p>
                    <a
                      href={buildGoogleMapsSearchUrl(
                        selectedBranch.address,
                        `Maya's Flower Shop ${selectedBranch.name}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[#493D36] underline underline-offset-4 decoration-[#493D36]/35 hover:decoration-[#493D36] transition-colors"
                    >
                      <span>Open in Google Maps</span>
                      <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" aria-hidden="true" />
                    </a>
                  </div>

                  {otherBranches.length > 0 && (
                    <div className="pt-2 border-t border-[#E9DED3]/80 space-y-1.5">
                      {otherBranches.map((branch) => (
                        <div key={branch.id} className="text-[12px] text-[#493D36]/75">
                          <span className="font-medium text-[#493D36]">
                            {branch.name}:
                          </span>{' '}
                          {branch.address}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Hours of Operation */}
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={expandedId === 'hours'}
                onClick={() => toggleSection('hours')}
                className="w-full flex items-center justify-between gap-3 py-1 text-left text-[#493D36] hover:text-[#777C68] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Clock
                    className="w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[12px] uppercase tracking-[0.14em] font-medium">
                    Hours of Operation
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0 transition-transform duration-200 ${
                    expandedId === 'hours' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {expandedId === 'hours' && (
                <div className="pt-2.5 pl-6.5 pr-1 space-y-2 text-[13px] leading-[1.6] text-[#493D36]/85">
                  <p className="font-medium text-[#493D36]">
                    {selectedBranch.hours}
                  </p>
                  {selectedBranch.pickupNote && (
                    <p className="text-[12px] text-[#493D36]/75">
                      {selectedBranch.pickupNote}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Delivery, Cutoff & Payment */}
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={expandedId === 'delivery_payment'}
                onClick={() => toggleSection('delivery_payment')}
                className="w-full flex items-center justify-between gap-3 py-1 text-left text-[#493D36] hover:text-[#777C68] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Truck
                    className="w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[12px] uppercase tracking-[0.14em] font-medium">
                    Delivery, Cutoff &amp; Payment
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0 transition-transform duration-200 ${
                    expandedId === 'delivery_payment' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {expandedId === 'delivery_payment' && (
                <dl className="pt-2.5 pl-6.5 pr-1 space-y-2 text-[13px] leading-[1.6] text-[#493D36]/85">
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-[#777C68]">
                      Delivery Area
                    </dt>
                    <dd>Within 30 km radius of Calaca &amp; Lemery studios.</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-[#777C68]">
                      Same-Day Cutoff
                    </dt>
                    <dd>2:00 PM daily, subject to flower availability.</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-[0.14em] text-[#777C68]">
                      Payment Methods
                    </dt>
                    <dd>Cash, GCash, and Bank Transfers.</dd>
                  </div>
                </dl>
              )}
            </div>

            {/* Contact Numbers */}
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={expandedId === 'contacts'}
                onClick={() => toggleSection('contacts')}
                className="w-full flex items-center justify-between gap-3 py-1 text-left text-[#493D36] hover:text-[#777C68] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Phone
                    className="w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[12px] uppercase tracking-[0.14em] font-medium">
                    Contact Numbers
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0 transition-transform duration-200 ${
                    expandedId === 'contacts' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {expandedId === 'contacts' && (
                <ul className="pt-2.5 pl-6.5 pr-1 space-y-2">
                  {branches.map((branch) => (
                    <li
                      key={branch.id}
                      className="flex items-center justify-between gap-3 text-[13px]"
                    >
                      <span className="text-[#493D36]/80">{branch.name}</span>
                      <a
                        href={`tel:${normalizePhoneForUri(branch.phone)}`}
                        className="font-medium tabular-nums text-[#493D36] underline underline-offset-4 decoration-[#493D36]/30 hover:decoration-[#493D36] transition-colors whitespace-nowrap shrink-0"
                      >
                        {branch.phone}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Facebook Pages */}
            <div className="py-2.5">
              <button
                type="button"
                aria-expanded={expandedId === 'facebook'}
                onClick={() => toggleSection('facebook')}
                className="w-full flex items-center justify-between gap-3 py-1 text-left text-[#493D36] hover:text-[#777C68] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Globe
                    className="w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[12px] uppercase tracking-[0.14em] font-medium">
                    Facebook Pages
                  </span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 stroke-[1.5] text-[#777C68] shrink-0 transition-transform duration-200 ${
                    expandedId === 'facebook' ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {expandedId === 'facebook' && (
                <ul className="pt-2.5 pl-6.5 pr-1 space-y-2">
                  {branches.map((branch) => (
                    <li
                      key={branch.id}
                      className="flex items-center justify-between gap-3 text-[13px]"
                    >
                      <span className="text-[#493D36]/80">
                        {branch.name} Page
                      </span>
                      <a
                        href={branch.facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] font-medium text-[#493D36] underline underline-offset-4 decoration-[#493D36]/30 hover:decoration-[#493D36] transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>Visit Page</span>
                        <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Direct Contact Actions */}
          <div className="px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-4 border-t border-[#E9DED3] bg-[#E9DED3]/35 space-y-2">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#6A5E56]">
              Direct Contact · {selectedBranch.name}
            </p>

            <a
              href={messengerAction.href}
              target={messengerAction.isMobileNative ? undefined : '_blank'}
              rel={messengerAction.isMobileNative ? undefined : 'noopener noreferrer'}
              onClick={messengerAction.handleClick}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#493D36] text-[#F7F4EF] text-[12px] tracking-[0.15em] uppercase font-medium hover:bg-[#3A302A] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
            >
              <MessageCircle className="w-4 h-4 stroke-[1.5] shrink-0" aria-hidden="true" />
              <span>Chat via Messenger</span>
            </a>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={smsHref}
                onClick={() => void copyTextToClipboard(quickGreeting)}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#FFFFFF] border border-[#493D36]/25 text-[#493D36] text-[11px] tracking-[0.13em] uppercase font-medium hover:border-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <MessageSquare className="w-3.5 h-3.5 stroke-[1.5] shrink-0" aria-hidden="true" />
                <span>Chat via SMS</span>
              </a>

              <a
                href={`tel:${normalizedActivePhone}`}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 bg-[#FFFFFF] border border-[#493D36]/25 text-[#493D36] text-[11px] tracking-[0.13em] uppercase font-medium hover:border-[#493D36] hover:bg-[#F7F4EF] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36]"
              >
                <Phone className="w-3.5 h-3.5 stroke-[1.5] shrink-0" aria-hidden="true" />
                <span>Call us Now</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Floating Trigger Button */}
      {!open && (
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={false}
          aria-controls="studio-concierge-panel"
          aria-label="Open studio concierge and FAQs"
          aria-hidden={hideOnMobileHero || undefined}
          tabIndex={hideOnMobileHero ? -1 : undefined}
          onClick={() => {
            setExpandedId(null);
            setOpen(true);
          }}
          className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center justify-center h-11 w-11 rounded-full bg-[#F7F4EF]/92 backdrop-blur-md text-[#493D36] border border-[#493D36]/20 shadow-[0_8px_22px_-6px_rgba(73,61,54,0.22)] hover:bg-[#FFFFFF] sm:h-12 sm:w-auto sm:rounded-none sm:px-4 sm:gap-2.5 sm:bg-[#493D36] sm:backdrop-blur-none sm:text-[#F7F4EF] sm:border-[#E9DED3]/25 sm:shadow-[0_12px_30px_-8px_rgba(73,61,54,0.42)] sm:hover:bg-[#3A302A] transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#493D36] ${
            hideOnMobileHero
              ? 'opacity-0 translate-y-2 pointer-events-none sm:opacity-100 sm:translate-y-0 sm:pointer-events-auto'
              : 'opacity-100 translate-y-0'
          }`}
        >
          <MessageCircle className="w-[19px] h-[19px] sm:w-5 sm:h-5 stroke-[1.5] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline text-[11px] uppercase tracking-[0.16em] font-medium">
            Studio Help
          </span>
        </button>
      )}
    </>
  );
}
