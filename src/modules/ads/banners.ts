import { formatWib, parseWibInput } from '@/lib/time';
import type { MediaItem } from '@/modules/media/types';
import { PLACEMENT_KEYS, type Placement } from './types';
import type { Errors } from './validate';

// Sponsor banners in the Newsroom: the form, the checks, and the status shown in lists. Pure.

export type BannerStatus = 'live' | 'scheduled' | 'ended' | 'off';

export const BANNER_STATUS_LABELS: Record<BannerStatus, string> = { live: 'Live', scheduled: 'Scheduled', ended: 'Ended', off: 'Off' };

export type BannerRow = {
  id: string;
  name: string;
  placement: Placement;
  mediaId: string;
  mobileMediaId: string | null;
  linkUrl: string;
  startsAt: string | null;
  endsAt: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  media: MediaItem | null;
  mobileMedia: MediaItem | null;
};

export type BannerValues = {
  name: string;
  placement: Placement;
  mediaId: string;
  mobileMediaId: string;
  linkUrl: string;
  /** datetime-local values in WIB, '' for none. */
  startsAt: string;
  endsAt: string;
  enabled: boolean;
};

export const BANNER_LIMITS = { name: 80, link: 2000 } as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function bannerStatus(banner: Pick<BannerRow, 'enabled' | 'startsAt' | 'endsAt'>, now: Date): BannerStatus {
  if (!banner.enabled) return 'off';
  if (banner.endsAt && new Date(banner.endsAt) <= now) return 'ended';
  if (banner.startsAt && new Date(banner.startsAt) > now) return 'scheduled';
  return 'live';
}

/** `1 Dec 2026 to 31 Dec 2026` style text for lists (the banner page shows the times). */
export function bannerDates(banner: Pick<BannerRow, 'startsAt' | 'endsAt'>): string {
  if (banner.startsAt && banner.endsAt) return `${formatWib(banner.startsAt, 'date')} to ${formatWib(banner.endsAt, 'date')}`;
  if (banner.startsAt) return `From ${formatWib(banner.startsAt, 'date')}`;
  if (banner.endsAt) return `Until ${formatWib(banner.endsAt, 'date')}`;
  return 'No end date';
}

/** A link readers may follow: https or http with a real host name, or an address on this site. */
export function checkBannerLink(value: string): boolean {
  if (/^\/(?!\/)\S*$/.test(value)) return true;
  if (!/^https?:\/\/\S+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return /\./.test(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === 'string' ? value : '';
};

export function parseBanner(form: FormData): { values: BannerValues; errors: Errors; startsAt: Date | null; endsAt: Date | null } {
  const errors: Errors = {};
  const placement = text(form, 'placement') as Placement;
  const values: BannerValues = {
    name: text(form, 'name').trim(),
    placement: PLACEMENT_KEYS.includes(placement) ? placement : 'top',
    mediaId: text(form, 'media_id').trim(),
    mobileMediaId: text(form, 'mobile_media_id').trim(),
    linkUrl: text(form, 'link_url').trim(),
    startsAt: text(form, 'starts_at').trim(),
    endsAt: text(form, 'ends_at').trim(),
    enabled: form.get('enabled') === 'on' || form.get('enabled') === 'true',
  };
  if (!values.name) errors.name = 'Give the banner a name, for example the sponsor and the campaign.';
  else if (values.name.length > BANNER_LIMITS.name) errors.name = `Keep the name under ${BANNER_LIMITS.name} characters.`;
  if (!PLACEMENT_KEYS.includes(placement)) errors.placement = 'Choose where the banner goes.';
  if (!UUID.test(values.mediaId)) errors.mediaId = 'Choose the banner image.';
  if (values.mobileMediaId && !UUID.test(values.mobileMediaId)) errors.mobileMediaId = 'Choose the image for phones again.';
  if (values.mobileMediaId && values.mobileMediaId === values.mediaId) values.mobileMediaId = '';
  if (!values.linkUrl) errors.linkUrl = 'Add the address the banner opens.';
  else if (values.linkUrl.length > BANNER_LIMITS.link || !checkBannerLink(values.linkUrl))
    errors.linkUrl = 'Use a full address that starts with https://, or an address on this site such as /partners.';
  const startsAt = values.startsAt ? parseWibInput(values.startsAt) : null;
  const endsAt = values.endsAt ? parseWibInput(values.endsAt) : null;
  if (values.startsAt && !startsAt) errors.startsAt = 'Use a real date and time.';
  if (values.endsAt && !endsAt) errors.endsAt = 'Use a real date and time.';
  if (startsAt && endsAt && endsAt <= startsAt) errors.endsAt = 'The end must come after the start.';
  return { values, errors, startsAt, endsAt };
}

/** Click-through rate as text: `2.4%`, or an em dash without views. */
export function ctr(views: number, clicks: number): string {
  if (!views) return '—';
  const rate = (clicks / views) * 100;
  return `${rate >= 10 ? rate.toFixed(0) : rate.toFixed(1)}%`;
}
