import { DEFAULT_LANDING_CONTENT } from '../../src/data/sampleStorefrontData';
import type { LandingContentSettings } from '../../src/types/storefront';
import { sanitizePublicImageUrl } from './cloudflare';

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
] as const;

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
  };
}
