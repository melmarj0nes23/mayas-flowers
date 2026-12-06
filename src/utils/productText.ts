export function normalizeProductNameKey(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function cleanProductName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function buildProductImageAlt(
  name: string,
  shortDescription: string,
  existingAlt?: string | null
): string {
  const cleanName = cleanProductName(name);
  const cleanShort = shortDescription.trim().replace(/\s+/g, ' ');
  const cleanAlt = (existingAlt ?? '').trim().replace(/\s+/g, ' ');

  if (
    cleanAlt &&
    normalizeProductNameKey(cleanAlt) !== normalizeProductNameKey(cleanName)
  ) {
    return cleanAlt.slice(0, 200);
  }

  if (cleanShort) {
    return `${cleanName} — ${cleanShort}`.slice(0, 200);
  }

  return `${cleanName} floral arrangement by Maya's Flower Shop`.slice(0, 200);
}
