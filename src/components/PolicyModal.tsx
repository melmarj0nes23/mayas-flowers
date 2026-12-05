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
      'Maya’s Flower Shop respects your privacy and handles all personal inquiry details with quiet care. During this storefront preview phase, no personal account credentials or payment information are collected or stored online.',
      'When you select a preferred branch (Calaca or Lemery, Batangas), that preference remains strictly within your current browsing session to help tailor studio availability details.',
      'As online client accounts and order services roll out in subsequent phases, a complete data protection notice compliant with the Philippine Data Privacy Act of 2012 will be published here.',
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    subtitle: "Maya's Flower Shop · Seasonal Floral Studio",
    paragraphs: [
      'Because fresh blooms follow seasonal harvests, specific stems and foliage hues in each hand-tied bouquet may vary subtly while preserving the signature silhouette, palette, and value shown.',
      'All sample prices displayed on this storefront are listed in Philippine Pesos (₱). Bespoke arrangements and same-day Batangas preparation are confirmed directly with our Calaca or Lemery studio.',
      'Complimentary care instructions accompany every arrangement so your flowers remain luminous for days after arrival.',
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
