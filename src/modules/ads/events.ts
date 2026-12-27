import type { EventTrigger, SiteEvents, Tracking } from './tracking';

// Conversion events: which call each platform gets for a reader action. Pure, so the Newsroom can show the names
// ("Sent as") and the tests can check every platform; src/components/site/ads/runtime.ts runs the calls.

/** Standard event names where the platform has one, a custom name where it does not. */
export const EVENT_NAMES: Record<
  EventTrigger,
  { ga4: string; meta: string; metaCustom: boolean; tiktok: string; pinterest: string; snapchat: string; reddit: string; redditCustom: boolean }
> = {
  article_view: {
    ga4: 'article_view',
    meta: 'ViewContent',
    metaCustom: false,
    tiktok: 'ViewContent',
    pinterest: 'pagevisit',
    snapchat: 'VIEW_CONTENT',
    reddit: 'ViewContent',
    redditCustom: false,
  },
  article_read: {
    ga4: 'article_read',
    meta: 'ArticleRead',
    metaCustom: true,
    tiktok: 'ArticleRead',
    pinterest: 'custom',
    snapchat: 'CUSTOM_EVENT_1',
    reddit: 'ArticleRead',
    redditCustom: true,
  },
  search: {
    ga4: 'search',
    meta: 'Search',
    metaCustom: false,
    tiktok: 'Search',
    pinterest: 'search',
    snapchat: 'SEARCH',
    reddit: 'Search',
    redditCustom: false,
  },
  share: {
    ga4: 'share',
    meta: 'Share',
    metaCustom: true,
    tiktok: 'Share',
    pinterest: 'custom',
    snapchat: 'SHARE',
    reddit: 'Share',
    redditCustom: true,
  },
  sponsor_click: {
    ga4: 'select_promotion',
    meta: 'SponsorClick',
    metaCustom: true,
    tiktok: 'SponsorClick',
    pinterest: 'custom',
    snapchat: 'CUSTOM_EVENT_2',
    reddit: 'SponsorClick',
    redditCustom: true,
  },
};

/** What the page knows about the action. Never anything about the reader. */
export type EventParams = {
  /** Article address (slug). */
  item?: string;
  section?: string;
  title?: string;
  /** Search words. */
  query?: string;
  /** Share or Copy link. */
  method?: string;
  /** Sponsor banner. */
  bannerId?: string;
  bannerName?: string;
  placement?: string;
};

export type PixelFn = 'gtag' | 'dataLayer' | 'fbq' | 'ttq' | 'lintrk' | 'twq' | 'pintrk' | 'snaptr' | 'uetq' | 'rdt' | 'clarity';
export type PixelCall = { fn: PixelFn; args: unknown[] };

export type EventConfig = { tracking: Tracking; metaPixelId: string; events: SiteEvents };

const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== '' && !(Array.isArray(value) && !value.length)));

function ga4Params(trigger: EventTrigger, p: EventParams) {
  switch (trigger) {
    case 'search':
      return clean({ search_term: p.query });
    case 'share':
      return clean({ method: p.method, content_type: 'article', item_id: p.item });
    case 'sponsor_click':
      return clean({ promotion_id: p.bannerId, promotion_name: p.bannerName, creative_slot: p.placement });
    default:
      return clean({ content_type: 'article', item_id: p.item, section: p.section });
  }
}

/** The calls for one reader action, for every platform that is set up. Empty when the event is off. */
export function eventCalls(trigger: EventTrigger, params: EventParams, config: EventConfig): PixelCall[] {
  const setting = config.events[trigger];
  if (!setting) return [];
  const names = EVENT_NAMES[trigger];
  const t = config.tracking;
  const ids = params.item ? [params.item] : [];
  const calls: PixelCall[] = [];

  if (t.ga4) calls.push({ fn: 'gtag', args: ['event', names.ga4, { ...ga4Params(trigger, params), send_to: t.ga4 }] });
  if (t.gtm) calls.push({ fn: 'dataLayer', args: [{ event: `pc_${trigger}`, ...ga4Params(trigger, params) }] });
  if (t.googleAds && setting.googleAdsLabel)
    calls.push({ fn: 'gtag', args: ['event', 'conversion', { send_to: `${t.googleAds}/${setting.googleAdsLabel}` }] });

  if (config.metaPixelId) {
    const meta =
      trigger === 'search'
        ? { search_string: params.query }
        : trigger === 'sponsor_click'
          ? { content_name: params.bannerName }
          : { content_type: 'article', content_ids: ids, content_category: params.section, content_name: params.title, method: params.method };
    calls.push({ fn: 'fbq', args: [names.metaCustom ? 'trackCustom' : 'track', names.meta, clean(meta)] });
  }
  if (t.tiktok) {
    const tiktok =
      trigger === 'search'
        ? { query: params.query }
        : trigger === 'sponsor_click'
          ? { content_name: params.bannerName }
          : { contents: params.item ? [clean({ content_id: params.item, content_name: params.title })] : [] };
    calls.push({ fn: 'ttq', args: ['track', names.tiktok, clean(tiktok)] });
  }
  if (t.linkedin && setting.linkedinId) calls.push({ fn: 'lintrk', args: ['track', { conversion_id: Number(setting.linkedinId) }] });
  if (t.x && setting.xEventId) calls.push({ fn: 'twq', args: ['event', setting.xEventId, {}] });
  if (t.pinterest) {
    const pin = trigger === 'search' ? { search_query: params.query } : names.pinterest === 'custom' ? { event_name: names.ga4 } : {};
    calls.push({ fn: 'pintrk', args: ['track', names.pinterest, clean(pin)] });
  }
  if (t.snapchat) {
    const snap = trigger === 'search' ? { search_string: params.query } : { item_ids: ids };
    calls.push({ fn: 'snaptr', args: ['track', names.snapchat, clean(snap)] });
  }
  if (t.uet)
    calls.push({
      fn: 'uetq',
      args: ['event', names.ga4, clean({ event_category: 'reader', event_label: params.item ?? params.bannerName, search_term: params.query })],
    });
  if (t.reddit)
    calls.push({ fn: 'rdt', args: names.redditCustom ? ['track', 'Custom', { customEventName: names.reddit }] : ['track', names.reddit] });
  if (t.clarity) calls.push({ fn: 'clarity', args: ['event', names.ga4] });
  return calls;
}

/** "Sent as" for the Newsroom: the name each set-up platform receives. */
export function sentAs(trigger: EventTrigger, tracking: Tracking, metaPixelId: string): { platform: string; name: string }[] {
  const names = EVENT_NAMES[trigger];
  const list: { platform: string; name: string }[] = [];
  if (tracking.ga4) list.push({ platform: 'Google Analytics', name: names.ga4 });
  if (tracking.gtm) list.push({ platform: 'Tag Manager', name: `pc_${trigger}` });
  if (metaPixelId) list.push({ platform: 'Meta', name: names.meta });
  if (tracking.tiktok) list.push({ platform: 'TikTok', name: names.tiktok });
  if (tracking.pinterest) list.push({ platform: 'Pinterest', name: names.pinterest });
  if (tracking.snapchat) list.push({ platform: 'Snapchat', name: names.snapchat });
  if (tracking.uet) list.push({ platform: 'Microsoft Ads', name: names.ga4 });
  if (tracking.reddit) list.push({ platform: 'Reddit', name: names.reddit });
  if (tracking.clarity) list.push({ platform: 'Clarity', name: names.ga4 });
  return list;
}
