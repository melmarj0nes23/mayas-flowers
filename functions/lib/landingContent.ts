import {
  DEFAULT_LANDING_CONTENT,
  OCCASIONS,
} from '../../src/data/sampleStorefrontData';
import type {
  LandingContentSettings,
  OccasionCategory,
  OccasionCoversMap,
  OccasionSlug,
} from '../../src/types/storefront';
import { sanitizePublicImageUrl } from './cloudflare';

export const OCCASION_SETTING_KEY_MAP: Record<
  OccasionSlug,
  { urlKey: string; altKey: string }
> = {
  birthday: {
    urlKey: 'occasion_birthday_image_url',
    altKey: 'occasion_birthday_image_alt',
  },
  anniversary: {
    urlKey: 'occasion_anniversary_image_url',
    altKey: 'occasion_anniversary_image_alt',
  },
  wedding: {
    urlKey: 'occasion_wedding_image_url',
    altKey: 'occasion_wedding_image_alt',
  },
  'just-because': {
    urlKey: 'occasion_just_because_image_url',
    altKey: 'occasion_just_because_image_alt',
  },
  sympathy: {
    urlKey: 'occasion_sympathy_image_url',
    altKey: 'occasion_sympathy_image_alt',
  },
};

export const LANDING_SETTING_KEYS = [
  'hero_eyebrow',
  'hero_headline',
  'hero_subheadline',
  'hero_cta_label',
  'hero_image_url',
  'hero_image_alt',
  'our_craft_eyebrow',
  'our_craft_headline',
  'our_craft_description',
  'our_craft_cta_label',
  'our_craft_image_url',
  'our_craft_image_alt',
  'occasion_birthday_image_url',
  'occasion_birthday_image_alt',
  'occasion_anniversary_image_url',
  'occasion_anniversary_image_alt',
  'occasion_wedding_image_url',
  'occasion_wedding_image_alt',
  'occasion_just_because_image_url',
  'occasion_just_because_image_alt',
  'occasion_sympathy_image_url',
  'occasion_sympathy_image_alt',
] as const;

export function buildOccasionCoversFromMap(
  settingsMap: Map<string, string>
): OccasionCoversMap {
  const resolveCover = (slug: OccasionSlug) => {
    const keys = OCCASION_SETTING_KEY_MAP[slug];
    const defaults = DEFAULT_LANDING_CONTENT.occasionCovers[slug];
    return {
      imageSrc:
        sanitizePublicImageUrl(settingsMap.get(keys.urlKey)) ?? defaults.imageSrc,
      imageAlt: settingsMap.get(keys.altKey) || defaults.imageAlt,
    };
  };

  return {
    birthday: resolveCover('birthday'),
    anniversary: resolveCover('anniversary'),
    wedding: resolveCover('wedding'),
    'just-because': resolveCover('just-because'),
    sympathy: resolveCover('sympathy'),
  };
}

export function buildOccasionsFromMap(
  settingsMap: Map<string, string>
): OccasionCategory[] {
  const covers = buildOccasionCoversFromMap(settingsMap);
  return OCCASIONS.map((occasion) => {
    const custom = covers[occasion.id];
    const isCustomImage = custom.imageSrc !== occasion.imageSrc;
    return {
      ...occasion,
      imageSrc: custom.imageSrc,
      imageAlt: custom.imageAlt,
      cropClassName: isCustomImage
        ? 'object-center group-hover:scale-[1.03]'
        : occasion.cropClassName,
    };
  });
}

export function buildLandingContentFromMap(
  settingsMap: Map<string, string>
): LandingContentSettings {
  const safeHeroImg =
    sanitizePublicImageUrl(settingsMap.get('hero_image_url')) ??
    DEFAULT_LANDING_CONTENT.hero.imageSrc;
  const safeCraftImg =
    sanitizePublicImageUrl(settingsMap.get('our_craft_image_url')) ??
    DEFAULT_LANDING_CONTENT.ourCraft.imageSrc;

  return {
    hero: {
      eyebrow:
        settingsMap.get('hero_eyebrow') || DEFAULT_LANDING_CONTENT.hero.eyebrow,
      headline:
        settingsMap.get('hero_headline') || DEFAULT_LANDING_CONTENT.hero.headline,
      subheadline:
        settingsMap.get('hero_subheadline') ||
        DEFAULT_LANDING_CONTENT.hero.subheadline,
      ctaLabel:
        settingsMap.get('hero_cta_label') || DEFAULT_LANDING_CONTENT.hero.ctaLabel,
      imageSrc: safeHeroImg,
      imageAlt:
        settingsMap.get('hero_image_alt') || DEFAULT_LANDING_CONTENT.hero.imageAlt,
    },
    ourCraft: {
      eyebrow:
        settingsMap.get('our_craft_eyebrow') ||
        DEFAULT_LANDING_CONTENT.ourCraft.eyebrow,
      headline:
        settingsMap.get('our_craft_headline') ||
        DEFAULT_LANDING_CONTENT.ourCraft.headline,
      description:
        settingsMap.get('our_craft_description') ||
        DEFAULT_LANDING_CONTENT.ourCraft.description,
      ctaLabel:
        settingsMap.get('our_craft_cta_label') ||
        DEFAULT_LANDING_CONTENT.ourCraft.ctaLabel,
      imageSrc: safeCraftImg,
      imageAlt:
        settingsMap.get('our_craft_image_alt') ||
        DEFAULT_LANDING_CONTENT.ourCraft.imageAlt,
    },
    occasionCovers: buildOccasionCoversFromMap(settingsMap),
  };
}
