import { ArrowUpRight } from 'lucide-react';
import type { BranchInfo } from '../types/storefront';
import {
  buildMessengerAction,
  normalizePhoneForUri,
} from '../utils/studioContactLinks';

interface AtelierGuideSectionProps {
  selectedBranch: BranchInfo;
  onContactClick: () => void;
}

const GUIDE_ITEMS = [
  {
    index: '01',
    title: 'How to Order',
    body: 'Curate your preferred arrangements in your quote bag online, or reach our Atelier directly through Messenger, SMS, or phone for bespoke assistance.',
  },
  {
    index: '02',
    title: 'Delivery Coverage',
    body: 'Hand-delivered by local courier within a 30-kilometer radius of our Calaca and Lemery, Batangas studios, with studio pickup also available daily.',
  },
  {
    index: '03',
    title: 'Same-Day Cutoff',
    body: 'Orders confirmed by 2:00 PM qualify for same-day delivery or pickup, subject to fresh flower availability for the day.',
  },
  {
    index: '04',
    title: 'Payment Methods',
    body: 'Settle confirmed quotes conveniently via Cash, GCash, or Bank Transfer. Details are shared directly once stem availability is verified.',
  },
] as const;

export function AtelierGuideSection({
  selectedBranch,
  onContactClick,
}: AtelierGuideSectionProps) {
  const messengerAction = buildMessengerAction(
    selectedBranch.facebookUrl,
    `Hello Maya's Flower Shop (${selectedBranch.name})! I would like to inquire about an arrangement.`
  );
  const normalizedPhone = normalizePhoneForUri(selectedBranch.phone);

  return (
    <section
      id="atelier-guide-section"
      aria-labelledby="atelier-guide-heading"
      className="bg-[#F7F4EF] border-t border-[#E9DED3] py-16 sm:py-20 lg:py-24"
    >
      <div className="max-w-[1520px] mx-auto px-5 sm:px-8 lg:px-12 xl:px-16">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-8 sm:pb-10 border-b border-[#E9DED3] text-center sm:text-left">
          <div>
            <p className="text-[12px] tracking-[0.2em] uppercase text-[#777C68] mb-3">
              Atelier Ordering &amp; Delivery
            </p>
            <h2
              id="atelier-guide-heading"
              className="font-serif text-[34px] sm:text-[42px] lg:text-[46px] font-normal leading-[1.12] text-[#493D36]"
            >
              Thoughtful Service, Start to Finish
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start lg:justify-end gap-x-6 gap-y-2 text-[12px] tracking-[0.14em] uppercase text-[#493D36]">
            <a
              href={messengerAction.href}
              target={messengerAction.isMobileNative ? undefined : '_blank'}
              rel={messengerAction.isMobileNative ? undefined : 'noopener noreferrer'}
              onClick={messengerAction.handleClick}
              className="inline-flex items-center gap-1 border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap"
            >
              <span>Message {selectedBranch.id === 'calaca' ? 'Calaca' : 'Lemery'}</span>
              <ArrowUpRight className="w-3.5 h-3.5 stroke-[1.5]" aria-hidden="true" />
            </a>
            <a
              href={`tel:${normalizedPhone}`}
              className="inline-flex items-center border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap tabular-nums"
            >
              Call {selectedBranch.phone}
            </a>
            <button
              type="button"
              onClick={onContactClick}
              className="inline-flex items-center border-b border-[#493D36]/40 pb-0.5 hover:border-[#493D36] hover:text-[#777C68] transition-colors whitespace-nowrap"
            >
              Studio Directory
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:gap-x-8 lg:gap-x-10">
          {GUIDE_ITEMS.map((item, idx) => (
            <div
              key={item.index}
              className={`py-7 sm:py-8 lg:py-9 text-center sm:text-left ${
                idx >= 2 ? 'sm:border-t sm:border-[#E9DED3] lg:border-t-0' : ''
              }`}
            >
              <p className="text-[11px] tracking-[0.2em] uppercase text-[#777C68] tabular-nums mb-2.5">
                {item.index}
              </p>
              <h3 className="font-serif text-[24px] sm:text-[26px] font-normal leading-[1.18] text-[#493D36] mb-3">
                {item.title}
              </h3>
              <p className="text-[14.5px] sm:text-[15px] leading-[1.7] text-[#493D36]/80">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
