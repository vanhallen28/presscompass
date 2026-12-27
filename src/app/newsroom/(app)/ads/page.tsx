import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ds/Button';
import { AdsPanel, type BannerItem } from '@/components/newsroom/ads/AdsPanel';
import type { SlotItem } from '@/components/newsroom/ads/AdsSections';
import { sectionForNotice } from '@/components/newsroom/ads/sections';
import { PageHeader } from '@/components/newsroom/ui';
import { wibDayStart } from '@/lib/time';
import { BANNER_STATUS_LABELS, bannerDates, bannerStatus, ctr } from '@/modules/ads/banners';
import { getAdSettings, getAdSlots, getBanners, getSponsorReport } from '@/modules/ads/queries';
import { AD_KINDS, ADSENSE_FORMATS, PLACEMENTS, type AdSlotRow } from '@/modules/ads/types';
import { requireStaff } from '@/modules/auth/staff';

export const metadata: Metadata = { title: 'Ads & tracking' };

// The Newsroom reads the session on every request, so its pages block on the server (Cache Components).
export const instant = false;

const NOTICES: Record<string, string> = {
  'slot-updated': 'Slot saved.',
  'banner-created': 'Banner added.',
  'banner-updated': 'Banner saved.',
  'banner-deleted': 'Banner deleted.',
};

function describe(slot: AdSlotRow) {
  if (slot.kind === 'adsense') {
    const format = ADSENSE_FORMATS.find((f) => f.value === slot.adsenseFormat)?.label ?? '';
    return slot.adsenseSlot ? `AdSense ${format.toLowerCase()}, unit ${slot.adsenseSlot}` : 'AdSense, no unit yet';
  }
  if (slot.kind === 'gpt') return slot.gptPath ? `Ad Manager ${slot.gptPath}` : 'Ad Manager, no unit yet';
  return slot.html ? 'Code from another network' : AD_KINDS[2].label + ', empty';
}

const size = (px: number) => (px === 0 ? 'hidden' : `${px} px`);

/** YYYY-MM-DD of a moment, in Jakarta. */
const wibDay = (date: Date) => new Date(wibDayStart(date).getTime() + 7 * 3600_000).toISOString().slice(0, 10);

export default async function AdsPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  await requireStaff();
  const now = new Date();
  const [{ notice }, settings, slots, banners, report] = await Promise.all([
    searchParams,
    getAdSettings(),
    getAdSlots(),
    getBanners(),
    getSponsorReport(wibDay(new Date(now.getTime() - 29 * 86_400_000)), wibDay(now)),
  ]);
  const { updatedAt, migrationMissing, ...initial } = settings;

  const slotItems: SlotItem[] = slots.map((slot) => {
    const place = PLACEMENTS.find((p) => p.key === slot.placement);
    return {
      placement: slot.placement,
      name: place?.name ?? slot.placement,
      where: place?.where ?? '',
      code: describe(slot),
      phones: size(slot.heightMobile),
      wide: size(slot.heightDesktop),
      enabled: slot.enabled,
    };
  });
  const totals = new Map(report?.banners.map((row) => [row.id, row]));
  const bannerItems: BannerItem[] = banners.map((banner) => {
    const status = bannerStatus(banner, now);
    const stats = totals.get(banner.id);
    return {
      id: banner.id,
      name: banner.name,
      placementName: PLACEMENTS.find((p) => p.key === banner.placement)?.name ?? banner.placement,
      status,
      statusLabel: BANNER_STATUS_LABELS[status],
      dates: bannerDates(banner),
      views: stats?.views ?? 0,
      clicks: stats?.clicks ?? 0,
      ctr: ctr(stats?.views ?? 0, stats?.clicks ?? 0),
      thumb: banner.media,
    };
  });

  return (
    <>
      <PageHeader
        title="Ads & tracking"
        description="Pixels and tags (Google, Meta, TikTok and others), conversion events, Google AdSense and sponsor banners. Readers see none of it until ads are turned on."
        actions={
          <ButtonLink href="/newsroom/ads/report" icon="chart">
            Report
          </ButtonLink>
        }
      />
      <AdsPanel
        initial={initial}
        updatedAt={updatedAt}
        migrationMissing={migrationMissing}
        slots={slotItems}
        banners={bannerItems}
        initialSection={sectionForNotice(notice)}
        notice={notice ? NOTICES[notice] : undefined}
      />
    </>
  );
}
