import type { BouquetSize } from '../types/storefront';

export const DEFAULT_BOUQUET_SIZE: BouquetSize = 'Signature';

export const BOUQUET_SIZE_OPTIONS: ReadonlyArray<{
  value: BouquetSize;
  label: string;
  caption: string;
}> = [
  { value: 'Petite', label: 'Petite', caption: 'Intimate' },
  { value: 'Signature', label: 'Signature', caption: 'Classic' },
  { value: 'Grand', label: 'Grand', caption: 'Statement' },
];

export const TARGET_BUDGET_OPTIONS: ReadonlyArray<string> = [
  'Under ₱1,500',
  '₱1,500 – ₱3,000',
  '₱3,000 – ₱5,000',
  '₱5,000+',
];

export function normalizeBouquetSize(raw: unknown): BouquetSize {
  if (raw === 'Petite' || raw === 'Signature' || raw === 'Grand') {
    return raw;
  }
  return DEFAULT_BOUQUET_SIZE;
}

export function getBagItemKey(productId: string, size: BouquetSize): string {
  return `${productId}::${size}`;
}
