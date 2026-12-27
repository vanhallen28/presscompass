import type { SiteImage } from '@/modules/site/types';
import type { Events, SiteEvents, Tracking, Verification } from './tracking';

// Ads on the public site: the fixed placements, what the Newsroom edits, and what the site reads
// (site_ads(), last defined in supabase/migrations/20261227000100_ads_tracking.sql).

export const PLACEMENTS = [
  { key: 'top', name: 'Below the header', where: 'Every site page, under the navigation and the Latest strip.' },
  { key: 'home_middle', name: 'Front page, between sections', where: 'After the second section row of the front page.' },
  { key: 'list', name: 'Story lists', where: 'Section, author, tag and search pages, after the sixth story.' },
  { key: 'article_inline_1', name: 'In the article, first', where: 'Inside the article text, after the paragraph you choose.' },
  { key: 'article_inline_2', name: 'In the article, second', where: 'Further down the article text, only when at least two more paragraphs follow.' },
  { key: 'article_end', name: 'After the article', where: 'Below the article text, before the sources.' },
  { key: 'article_rail', name: 'Article sidebar', where: 'In the right-hand column under Related. Wide screens only.' },
  { key: 'footer', name: 'Above the footer', where: 'Every site page, above the navy footer.' },
] as const;

export type Placement = (typeof PLACEMENTS)[number]['key'];
export const PLACEMENT_KEYS = PLACEMENTS.map((p) => p.key) as readonly Placement[];
export const INLINE_PLACEMENTS: readonly Placement[] = ['article_inline_1', 'article_inline_2'];

export type AdKind = 'adsense' | 'gpt' | 'html';
export const AD_KINDS: { value: AdKind; label: string }[] = [
  { value: 'adsense', label: 'Google AdSense unit' },
  { value: 'gpt', label: 'Google Ad Manager (GPT)' },
  { value: 'html', label: 'Code from another network' },
];

export type AdsenseFormat = 'display' | 'in-article' | 'in-feed' | 'multiplex';
export const ADSENSE_FORMATS: { value: AdsenseFormat; label: string }[] = [
  { value: 'display', label: 'Display (responsive)' },
  { value: 'in-article', label: 'In-article' },
  { value: 'in-feed', label: 'In-feed' },
  { value: 'multiplex', label: 'Multiplex' },
];

export type AdSettings = {
  enabled: boolean;
  consentRequired: boolean;
  privacyUrl: string;
  label: string;
  adsenseClient: string;
  adsenseAuto: boolean;
  metaPixelId: string;
  headCode: string;
  bodyCode: string;
  verificationMeta: string;
  adsTxt: string;
  /** Pixels and tags by ID (v0.6.2). */
  tracking: Tracking;
  /** Domain verification codes (v0.6.2). */
  verification: Verification;
  /** Conversion events (v0.6.2). */
  events: Events;
};

export type AdSlotConfig = {
  placement: Placement;
  kind: AdKind;
  adsenseSlot: string;
  adsenseFormat: AdsenseFormat;
  adsenseLayoutKey: string;
  gptPath: string;
  gptSizes: string;
  html: string;
  heightMobile: number;
  heightDesktop: number;
  paragraph: number;
};

export type AdSlotRow = AdSlotConfig & { enabled: boolean; updatedAt: string };

/** A live sponsor banner as the site reads it: one per place at most. */
export type SiteBanner = {
  id: string;
  name: string;
  placement: Placement;
  link: string;
  image: SiteImage;
  mobileImage: SiteImage | null;
  /** For the in-article places: after which paragraph (the slot's setting). */
  paragraph: number;
};

/** What the site reads. Code fields, `tracking`, `events`, `slots` and `banners` are empty while ads are off. */
export type SiteAds = Omit<AdSettings, 'events'> & { events: SiteEvents; slots: AdSlotConfig[]; banners: SiteBanner[] };

export const NO_ADS: SiteAds = {
  enabled: false,
  consentRequired: true,
  privacyUrl: '',
  label: 'Advertisement',
  adsenseClient: '',
  adsenseAuto: false,
  metaPixelId: '',
  headCode: '',
  bodyCode: '',
  verificationMeta: '',
  adsTxt: '',
  tracking: {},
  verification: {},
  events: {},
  slots: [],
  banners: [],
};

/**
 * Code from Google, Meta or another network will run on the site, so the consent script and banner are needed.
 * Sponsor banners alone do not count: they are plain images and links, counted without cookies.
 */
export function adsActive(ads: SiteAds): boolean {
  return (
    ads.enabled &&
    (ads.slots.length > 0 ||
      ads.adsenseAuto ||
      Boolean(ads.metaPixelId || ads.headCode || ads.bodyCode) ||
      Object.values(ads.tracking ?? {}).some(Boolean))
  );
}

/** The live sponsor banner for a placement, or undefined. */
export function bannerFor(ads: SiteAds, placement: Placement): SiteBanner | undefined {
  return ads.enabled ? (ads.banners ?? []).find((banner) => banner.placement === placement) : undefined;
}

/** The ad slot for a placement while ads are on, or undefined. A live sponsor banner takes its place. */
export function slotFor(ads: SiteAds, placement: Placement): AdSlotConfig | undefined {
  if (!ads.enabled || bannerFor(ads, placement)) return undefined;
  return ads.slots.find((slot) => slot.placement === placement);
}

/** A banner or an ad will fill this placement. */
export function hasFill(ads: SiteAds, placement: Placement): boolean {
  return Boolean(bannerFor(ads, placement) ?? slotFor(ads, placement));
}

/** For the in-article places: the paragraph after which the banner or ad goes, or undefined when nothing fills it. */
export function inlineParagraph(ads: SiteAds, placement: Placement): number | undefined {
  return bannerFor(ads, placement)?.paragraph ?? slotFor(ads, placement)?.paragraph;
}
