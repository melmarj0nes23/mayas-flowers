import type { OccasionSlug } from '../types/storefront';

export const CANONICAL_OCCASION_SLUGS: readonly OccasionSlug[] = [
  'celebrations',
  'wedding',
  'sympathy',
  'altars',
] as const;

export const OCCASION_LABELS: Record<OccasionSlug, string> = {
  celebrations: 'Celebrations',
  wedding: 'Wedding',
  sympathy: 'Sympathy',
  altars: 'Altars',
};

/**
 * Normalizes canonical and legacy occasion slugs into the 4 active Moment categories.
 * Legacy birthday, anniversary, and just-because tags fold seamlessly into "celebrations".
 */
export function normalizeOccasionSlug(raw: unknown): OccasionSlug | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (
    cleaned === 'celebrations' ||
    cleaned === 'celebration' ||
    cleaned === 'birthday' ||
    cleaned === 'anniversary' ||
    cleaned === 'just-because'
  ) {
    return 'celebrations';
  }
  if (cleaned === 'wedding' || cleaned === 'weddings') {
    return 'wedding';
  }
  if (cleaned === 'sympathy') {
    return 'sympathy';
  }
  if (cleaned === 'altars' || cleaned === 'altar') {
    return 'altars';
  }
  return null;
}

export function normalizeOccasionList(raw: unknown): OccasionSlug[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<OccasionSlug>();
  const result: OccasionSlug[] = [];
  for (const item of raw) {
    const normalized = normalizeOccasionSlug(item);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}
