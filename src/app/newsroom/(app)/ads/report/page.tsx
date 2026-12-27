import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '@/components/newsroom/ads/panel.module.css';
import { Notice, PageHeader, ui } from '@/components/newsroom/ui';
import { formatWib, wibDayStart } from '@/lib/time';
import { BANNER_STATUS_LABELS, bannerStatus, ctr } from '@/modules/ads/banners';
import { getAdSettings, getBanners, getSponsorReport } from '@/modules/ads/queries';
import { PLACEMENTS } from '@/modules/ads/types';
import { requireStaff } from '@/modules/auth/staff';
import { ChartFigure } from '@/modules/content/ChartFigure';
import dash from '../../newsroom.module.css';

export const metadata: Metadata = { title: 'Ads report' };

// The Newsroom reads the session on every request, so its pages block on the server (Cache Components).
export const instant = false;

const PERIODS = [7, 30, 90] as const;
const DAY = 86_400_000;

/** YYYY-MM-DD of a moment, in Jakarta. */
const wibDay = (date: Date) => new Date(wibDayStart(date).getTime() + 7 * 3600_000).toISOString().slice(0, 10);

type Settings = Awaited<ReturnType<typeof getAdSettings>>;

/** Where each platform shows its own numbers. */
const DASHBOARDS: { name: string; href: string; on: (s: Settings) => boolean }[] = [
  { name: 'Google Analytics', href: 'https://analytics.google.com/', on: (s) => Boolean(s.tracking.ga4) },
  { name: 'Google Tag Manager', href: 'https://tagmanager.google.com/', on: (s) => Boolean(s.tracking.gtm) },
  { name: 'Google Ads', href: 'https://ads.google.com/', on: (s) => Boolean(s.tracking.googleAds) },
  { name: 'Google AdSense', href: 'https://adsense.google.com/', on: (s) => Boolean(s.adsenseClient) },
  { name: 'Meta Events Manager', href: 'https://business.facebook.com/events_manager2/', on: (s) => Boolean(s.metaPixelId) },
  { name: 'TikTok Ads Manager', href: 'https://ads.tiktok.com/', on: (s) => Boolean(s.tracking.tiktok) },
  { name: 'LinkedIn Campaign Manager', href: 'https://www.linkedin.com/campaignmanager/', on: (s) => Boolean(s.tracking.linkedin) },
  { name: 'X Ads', href: 'https://ads.x.com/', on: (s) => Boolean(s.tracking.x) },
  { name: 'Pinterest Ads', href: 'https://ads.pinterest.com/', on: (s) => Boolean(s.tracking.pinterest) },
  { name: 'Snapchat Ads Manager', href: 'https://ads.snapchat.com/', on: (s) => Boolean(s.tracking.snapchat) },
  { name: 'Microsoft Clarity', href: 'https://clarity.microsoft.com/', on: (s) => Boolean(s.tracking.clarity) },
  { name: 'Microsoft Advertising', href: 'https://ads.microsoft.com/', on: (s) => Boolean(s.tracking.uet) },
  { name: 'Reddit Ads', href: 'https://ads.reddit.com/', on: (s) => Boolean(s.tracking.reddit) },
];

const dayLabel = (day: string) => formatWib(`${day}T05:00:00Z`, 'date').replace(/ \d{4}$/, '');

export default async function AdsReportPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireStaff();
  const { days: daysParam } = await searchParams;
  const days = PERIODS.find((period) => String(period) === daysParam) ?? 30;
  const now = new Date();
  const from = wibDay(new Date(now.getTime() - (days - 1) * DAY));
  const to = wibDay(now);
  const [settings, banners, report] = await Promise.all([getAdSettings(), getBanners(), getSponsorReport(from, to)]);

  const views = report?.banners.reduce((sum, row) => sum + row.views, 0) ?? 0;
  const clicks = report?.banners.reduce((sum, row) => sum + row.clicks, 0) ?? 0;
  const live = banners.filter((banner) => bannerStatus(banner, now) === 'live').length;
  const byId = new Map(banners.map((banner) => [banner.id, banner]));
  const labels = report?.days.map((row) => dayLabel(row.day)) ?? [];
  const dashboards = DASHBOARDS.filter((item) => item.on(settings));

  return (
    <>
      <PageHeader
        title="Ads report"
        description="Views and clicks of your sponsor banners, counted on the site without cookies. Days in Western Indonesia Time (WIB)."
        back={{ href: '/newsroom/ads', label: 'Ads & tracking' }}
      />
      <nav className={styles.buttons} aria-label="Period" style={{ marginBottom: 'var(--space-5)' }}>
        {PERIODS.map((period) => (
          <Link
            key={period}
            href={`/newsroom/ads/report?days=${period}`}
            aria-current={period === days ? 'page' : undefined}
            className={styles.period}
          >
            Last {period} days
          </Link>
        ))}
      </nav>

      {!report ? (
        <Notice tone="error">
          The report needs the v0.6.2 database update. Apply supabase/migrations/20261227000100_ads_tracking.sql in Supabase.
        </Notice>
      ) : (
        <>
          <ul className={dash.stats} aria-label="Sponsor banners at a glance">
            {[
              {
                label: 'Views',
                value: views.toLocaleString('en-GB'),
                note: `${formatWib(`${from}T05:00:00Z`, 'date')} to ${formatWib(`${to}T05:00:00Z`, 'date')}`,
              },
              { label: 'Clicks', value: clicks.toLocaleString('en-GB'), note: 'Readers who opened a sponsor’s link' },
              { label: 'Click-through rate', value: ctr(views, clicks), note: 'Clicks for every 100 views' },
              { label: 'Live banners', value: String(live), note: `${banners.length} banners in all` },
            ].map((card) => (
              <li key={card.label}>
                <div className={dash.stat}>
                  <span className={dash.statLabel}>{card.label}</span>
                  <b className={dash.statValue}>{card.value}</b>
                  <small className={dash.statNote}>{card.note}</small>
                </div>
              </li>
            ))}
          </ul>

          <div className={styles.form}>
            <section className={styles.card} aria-label="Views and clicks per day">
              {views + clicks === 0 ? (
                <p className={styles.note}>
                  No views or clicks in this period yet. Banners are counted only while ads are on and the banner is live.
                </p>
              ) : (
                <>
                  <ChartFigure
                    chart={{
                      kind: 'bar',
                      title: 'Views per day',
                      subtitle: '',
                      source: '',
                      axis: 'Day',
                      labels,
                      series: [{ name: 'Views', values: report.days.map((row) => row.views) }],
                    }}
                  />
                  <ChartFigure
                    chart={{
                      kind: 'bar',
                      title: 'Clicks per day',
                      subtitle: '',
                      source: '',
                      axis: 'Day',
                      labels,
                      series: [{ name: 'Clicks', values: report.days.map((row) => row.clicks) }],
                    }}
                  />
                </>
              )}
            </section>

            <section className={styles.card} aria-label="Banners">
              <h2 className={styles.cardTitle}>Banners</h2>
              {report.banners.length === 0 ? (
                <p className={styles.note}>
                  No sponsor banners yet. <Link href="/newsroom/ads/banners/new">Add one</Link>.
                </p>
              ) : (
                <div className={ui.tableWrap}>
                  <table className={ui.table}>
                    <thead>
                      <tr>
                        <th scope="col">Banner</th>
                        <th scope="col">Status</th>
                        <th scope="col" className={styles.num}>
                          Views
                        </th>
                        <th scope="col" className={styles.num}>
                          Clicks
                        </th>
                        <th scope="col" className={styles.num}>
                          CTR
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.banners.map((row) => {
                        const banner = byId.get(row.id);
                        const status = banner ? bannerStatus(banner, now) : 'off';
                        return (
                          <tr key={row.id}>
                            <td className={ui.cellTitle}>
                              <Link href={`/newsroom/ads/banners/${row.id}`}>{row.name}</Link>
                              <span className={ui.slug}>{PLACEMENTS.find((p) => p.key === row.placement)?.name ?? row.placement}</span>
                            </td>
                            <td>
                              <span className={styles.status} data-status={status}>
                                {BANNER_STATUS_LABELS[status]}
                              </span>
                            </td>
                            <td className={styles.num}>{row.views.toLocaleString('en-GB')}</td>
                            <td className={styles.num}>{row.clicks.toLocaleString('en-GB')}</td>
                            <td className={styles.num}>{ctr(row.views, row.clicks)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={styles.card} aria-label="Numbers from the platforms">
              <h2 className={styles.cardTitle}>Numbers from the platforms</h2>
              <p className={styles.note}>
                Readers, conversions and ad earnings are counted by each platform, in its own dashboard. Only readers who accept cookies are counted
                there.
              </p>
              {dashboards.length === 0 ? (
                <p className={styles.note}>
                  No platform is set up yet. <Link href="/newsroom/ads#google">Set one up</Link>.
                </p>
              ) : (
                <ul className={styles.summary}>
                  {dashboards.map((item) => (
                    <li key={item.name}>
                      <span className={styles.summaryName}>{item.name}</span>
                      <a href={item.href} target="_blank" rel="noopener noreferrer">
                        Open {item.name}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
