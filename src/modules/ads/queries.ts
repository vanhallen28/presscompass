import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { createPublicClient, createSessionClient } from '@/lib/supabase/clients';
import { TAGS } from '@/modules/site/cache';
import { mediaByIds } from '@/modules/media/queries';
import type { BannerRow } from './banners';
import type { Events, Tracking, Verification } from './tracking';
import { NO_ADS, PLACEMENT_KEYS, type AdSettings, type AdSlotRow, type Placement, type SiteAds } from './types';

// Ads data. The site reads site_ads() (cached with the rest of the site, tag `site`); the Newsroom reads the
// tables with the owner's session.

/** What the site needs. Falls back to no ads when the migration is missing, so pages still render. */
export async function getSiteAds(): Promise<SiteAds> {
  'use cache';
  cacheLife('hours');
  cacheTag(TAGS.site);
  const { data, error } = await createPublicClient().rpc('site_ads');
  if (error || !data) return NO_ADS;
  return { ...NO_ADS, ...(data as SiteAds) };
}

type SettingsRow = {
  enabled: boolean;
  consent_required: boolean;
  privacy_url: string;
  label: string;
  adsense_client: string;
  adsense_auto: boolean;
  meta_pixel_id: string;
  head_code: string;
  body_code: string;
  verification_meta: string;
  ads_txt: string;
  tracking?: Tracking;
  verification?: Verification;
  events?: Events;
  updated_at: string;
};

/** The settings, when they were last saved, and whether the v0.6.2 migration is still missing. */
export type AdSettingsRead = AdSettings & { updatedAt: string; migrationMissing: boolean };

type SlotDbRow = {
  placement: Placement;
  enabled: boolean;
  kind: AdSlotRow['kind'];
  adsense_slot: string;
  adsense_format: AdSlotRow['adsenseFormat'];
  adsense_layout_key: string;
  gpt_path: string;
  gpt_sizes: string;
  html: string;
  height_mobile: number;
  height_desktop: number;
  paragraph: number;
  updated_at: string;
};

export async function getAdSettings(): Promise<AdSettingsRead> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.from('ad_settings').select('*').maybeSingle<SettingsRow>();
  if (error) throw new Error(`ad_settings: ${error.message}`);
  if (!data) throw new Error('ad_settings: the settings row is missing. Run npm run db:push.');
  return {
    enabled: data.enabled,
    consentRequired: data.consent_required,
    privacyUrl: data.privacy_url,
    label: data.label,
    adsenseClient: data.adsense_client,
    adsenseAuto: data.adsense_auto,
    metaPixelId: data.meta_pixel_id,
    headCode: data.head_code,
    bodyCode: data.body_code,
    verificationMeta: data.verification_meta,
    adsTxt: data.ads_txt,
    tracking: data.tracking ?? {},
    verification: data.verification ?? {},
    events: data.events ?? {},
    updatedAt: data.updated_at,
    migrationMissing: data.tracking === undefined,
  };
}

export async function getAdSlots(): Promise<AdSlotRow[]> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.from('ad_slots').select('*').returns<SlotDbRow[]>();
  if (error) throw new Error(`ad_slots: ${error.message}`);
  const rows = (data ?? []).map((row): AdSlotRow => ({
    placement: row.placement,
    enabled: row.enabled,
    kind: row.kind,
    adsenseSlot: row.adsense_slot,
    adsenseFormat: row.adsense_format,
    adsenseLayoutKey: row.adsense_layout_key,
    gptPath: row.gpt_path,
    gptSizes: row.gpt_sizes,
    html: row.html,
    heightMobile: row.height_mobile,
    heightDesktop: row.height_desktop,
    paragraph: row.paragraph,
    updatedAt: row.updated_at,
  }));
  return rows.sort((a, b) => PLACEMENT_KEYS.indexOf(a.placement) - PLACEMENT_KEYS.indexOf(b.placement));
}

// ---------------------------------------------------------------- sponsor banners

type BannerDbRow = {
  id: string;
  name: string;
  placement: Placement;
  media_id: string;
  mobile_media_id: string | null;
  link_url: string;
  starts_at: string | null;
  ends_at: string | null;
  enabled: boolean;
  created_at: string;
  updated_at: string;
};

const BANNER_COLUMNS = 'id,name,placement,media_id,mobile_media_id,link_url,starts_at,ends_at,enabled,created_at,updated_at';

/** Is the code a "relation does not exist" from PostgREST (the v0.6.2 migration is missing)? */
const missingTable = (error: { code?: string; message: string }) =>
  error.code === 'PGRST205' || error.code === '42P01' || /does not exist|could not find the table/i.test(error.message);

async function withMedia(rows: BannerDbRow[]): Promise<BannerRow[]> {
  const media = await mediaByIds(rows.flatMap((row) => [row.media_id, row.mobile_media_id]));
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    placement: row.placement,
    mediaId: row.media_id,
    mobileMediaId: row.mobile_media_id,
    linkUrl: row.link_url,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    enabled: row.enabled,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    media: media.get(row.media_id) ?? null,
    mobileMedia: row.mobile_media_id ? (media.get(row.mobile_media_id) ?? null) : null,
  }));
}

/** All banners, newest first. Empty (not an error) while the v0.6.2 migration is missing. */
export async function getBanners(): Promise<BannerRow[]> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from('sponsor_banners')
    .select(BANNER_COLUMNS)
    .order('created_at', { ascending: false })
    .returns<BannerDbRow[]>();
  if (error) {
    if (missingTable(error)) return [];
    throw new Error(`sponsor_banners: ${error.message}`);
  }
  return withMedia(data ?? []);
}

export async function getBanner(id: string): Promise<BannerRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createSessionClient();
  const { data, error } = await supabase.from('sponsor_banners').select(BANNER_COLUMNS).eq('id', id).maybeSingle<BannerDbRow>();
  if (error) {
    if (missingTable(error)) return null;
    throw new Error(`sponsor_banners: ${error.message}`);
  }
  return data ? (await withMedia([data]))[0] : null;
}

export type SponsorReport = {
  from: string;
  to: string;
  banners: { id: string; name: string; placement: Placement; views: number; clicks: number }[];
  days: { day: string; views: number; clicks: number }[];
};

/** Views and clicks between two days (YYYY-MM-DD, Jakarta), or null while the v0.6.2 migration is missing. */
export async function getSponsorReport(from: string, to: string): Promise<SponsorReport | null> {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.rpc('sponsor_report', { p_from: from, p_to: to });
  if (error) {
    if (error.code === 'PGRST202' || /sponsor_report/.test(error.message)) return null;
    throw new Error(`sponsor_report: ${error.message}`);
  }
  const report = data as Omit<SponsorReport, 'from' | 'to'>;
  return {
    from,
    to,
    banners: report.banners.map((row) => ({ ...row, views: Number(row.views), clicks: Number(row.clicks) })),
    days: report.days.map((row) => ({ ...row, views: Number(row.views), clicks: Number(row.clicks) })),
  };
}
