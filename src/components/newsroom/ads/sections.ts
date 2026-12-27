import type { IconName } from '@/components/ds/Icon';

// The sections of the Ads & tracking panel, in the order of the menu.

export const AD_SECTIONS = [
  {
    key: 'status',
    label: 'Status',
    icon: 'sliders',
    description: 'The master switch for every pixel, AdSense and the sponsor banners on the site.',
  },
  {
    key: 'google',
    label: 'Google: Analytics, Tag Manager, Ads',
    icon: 'chart',
    description: 'Google Analytics 4, Google Tag Manager and the Google Ads tag. Consent Mode signals are sent for you.',
  },
  {
    key: 'meta',
    label: 'Meta: Facebook & Instagram',
    icon: 'globe',
    description: 'The Meta Pixel measures readers who arrive from Facebook and Instagram ads, and builds audiences for them.',
  },
  { key: 'tiktok', label: 'TikTok', icon: 'smartphone', description: 'The TikTok Pixel measures readers who arrive from TikTok ads.' },
  {
    key: 'other',
    label: 'Other platforms',
    icon: 'layers',
    description: 'LinkedIn, X, Pinterest, Snapchat, Microsoft Clarity, Microsoft Advertising and Reddit.',
  },
  {
    key: 'code',
    label: 'Custom code',
    icon: 'code',
    description: 'Code from networks without their own field here. It loads after consent, on every site page.',
  },
  {
    key: 'events',
    label: 'Conversion events',
    icon: 'check',
    description: 'Reader actions sent to the pixels you set up, so ad platforms can measure and optimise your campaigns.',
  },
  {
    key: 'verification',
    label: 'Domain verification',
    icon: 'search',
    description: 'Codes that prove to Google, Bing, Meta and others that the site is yours. They stay in the page source while ads are off.',
  },
  {
    key: 'consent',
    label: 'Cookie consent',
    icon: 'shield',
    description: 'The banner that asks readers before any ad or tracking code loads, and the link to your privacy policy.',
  },
  { key: 'adsense', label: 'Google AdSense', icon: 'grid', description: 'Publisher ID, Auto ads, the eight ad slots on the site, and ads.txt.' },
  {
    key: 'banners',
    label: 'Sponsor banners',
    icon: 'image',
    description: 'Banners you sell directly: your image, the sponsor’s link, a place on the site and the dates it runs.',
  },
] as const satisfies readonly { key: string; label: string; icon: IconName; description: string }[];

export type AdSectionKey = (typeof AD_SECTIONS)[number]['key'];

export const isAdSection = (value: string): value is AdSectionKey => AD_SECTIONS.some((section) => section.key === value);

/** The section to open after a redirect with a notice (slot or banner saved). */
export function sectionForNotice(notice: string | undefined): AdSectionKey {
  if (notice?.startsWith('banner-')) return 'banners';
  if (notice === 'slot-updated') return 'adsense';
  return 'status';
}
