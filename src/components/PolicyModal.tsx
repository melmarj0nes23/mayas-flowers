import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { PolicyDocumentType } from '../types/storefront';
import { useBodyScrollLock } from '../utils/useBodyScrollLock';

interface PolicyModalProps {
  documentType: PolicyDocumentType | null;
  onClose: () => void;
}

const POLICY_CONTENT: Record<
  PolicyDocumentType,
  { title: string; subtitle: string; paragraphs: string[] }
> = {
  privacy: {
    title: 'Privacy Policy',
    subtitle: "Maya's Flower Shop · Batangas, Philippines",
    paragraphs: [
      'Maya’s Flower Shop values your privacy and handles all personal information in accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173).',
      'When you submit a quote inquiry, place an order, or create an optional client account, we collect only the details needed to prepare and fulfill your floral request—such as your name, mobile number, optional email address, preferred studio branch, recipient details, delivery address, and card message.',
      'Your information is used strictly to communicate quotations, coordinate local Batangas delivery or studio pickup, and maintain your saved bag or inquiry history. We never sell or rent your personal data to third parties, and only share delivery contact details with our assigned courier when fulfilling your order.',
      'To request access to, correction of, or deletion of your personal records, please contact our Calaca or Lemery studio via flowershopmaya@gmail.com or our official studio phone numbers.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: "Maya's Flower Shop · Seasonal Floral Studio",
    paragraphs: [
      'All arrangements are handcrafted to order using fresh seasonal blooms. Because flower harvests vary week to week, specific stems or foliage accents may be thoughtfully substituted while preserving the overall silhouette, color palette, and value of your confirmed quote.',
      'Pricing is provided upon quotation through our website inquiry form or official studio channels (Facebook Messenger, SMS, or phone). Confirmed orders may be settled via Cash, GCash, or Bank Transfer.',
      'Same-day delivery and studio pickup are available for orders confirmed by 2:00 PM, subject to daily flower availability. Local courier delivery covers locations within a 30-kilometer radius of our Calaca and Lemery, Batangas studios.',
      'Because floral stems are sourced and prepared fresh per order, please notify your fulfilling studio as early as possible for schedule changes or cancellations prior to arrangement preparation.',
    ],
  },
  care: {
    title: 'Flower Care Guide',
    subtitle: 'Extending the Life of Your Blooms',
    paragraphs: [
      'Upon receiving your hand-tied bouquet, trim approximately 1.5 cm from each stem at a clean 45-degree angle using sharp floral shears.',
      'Place stems promptly into a thoroughly cleaned vase filled with cool, fresh water, removing any foliage that would sit beneath the waterline.',
      'Refresh the water every two days and display your arrangement away from direct midday heat, ripening fruit, and strong drafts to preserve petal freshness.',
    ],
  },
};

export function PolicyModal({ documentType, onClose }: PolicyModalProps) {
  useBodyScrollLock(Boolean(documentType));

  useEffect(() => {
    if (!documentType) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [documentType, onClose]);

  if (!documentType) return null;
  const doc = POLICY_CONTENT[documentType];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="policy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#493D36]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-[#F7F4EF] border border-[#E9DED3] p-6 sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-10 h-10 text-[#493D36] hover:text-[#777C68] transition-colors"
        >
          <X className="w-5 h-5 stroke-[1.4]" aria-hidden="true" />
        </button>

        <p className="text-[12px] tracking-[0.18em] uppercase text-[#777C68] mb-2 pr-10">
          {doc.subtitle}
        </p>
        <h2
          id="policy-modal-title"
          className="font-serif text-[28px] sm:text-[34px] font-normal leading-tight text-[#493D36] mb-6 pr-10"
        >
          {doc.title}
        </h2>

        <div className="space-y-4 text-[15px] sm:text-[16px] leading-[1.75] text-[#493D36]/80">
          {doc.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
