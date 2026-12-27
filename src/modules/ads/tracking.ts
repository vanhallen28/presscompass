// Pixels and tags by ID (ad_settings.tracking), domain verification codes (ad_settings.verification) and conversion
// events (ad_settings.events). Pure: shared by the Newsroom form, the Server Action, the site and the tests. The
// patterns match the checks in supabase/migrations/20261227000100_ads_tracking.sql.

export type TrackerKey = 'ga4' | 'gtm' | 'googleAds' | 'tiktok' | 'linkedin' | 'x' | 'pinterest' | 'snapchat' | 'clarity' | 'uet' | 'reddit';
export type TrackerGroup = 'google' | 'tiktok' | 'other';

export type Tracker = {
  key: TrackerKey;
  group: TrackerGroup;
  /** The platform, as its owner names it. */
  name: string;
  /** The field label, unique on the page. */
  label: string;
  placeholder: string;
  /** Where to find the ID, in the platform's own menus. */
  where: string;
  /** The stored form. */
  pattern: RegExp;
  /** Finds the ID inside whatever was pasted (the bare ID, or the platform's install code). */
  find: RegExp;
  normalize: (value: string) => string;
};

const upper = (value: string) => value.toUpperCase();
const lower = (value: string) => value.toLowerCase();
const same = (value: string) => value;

export const TRACKERS: readonly Tracker[] = [
  {
    key: 'ga4',
    group: 'google',
    name: 'Google Analytics 4',
    label: 'Google Analytics 4 measurement ID',
    placeholder: 'G-XXXXXXXXXX',
    where: 'Google Analytics: Admin, Data streams, your web stream.',
    pattern: /^G-[A-Z0-9]{4,20}$/,
    find: /\bG-[A-Z0-9]{4,20}\b/i,
    normalize: upper,
  },
  {
    key: 'gtm',
    group: 'google',
    name: 'Google Tag Manager',
    label: 'Tag Manager container ID',
    placeholder: 'GTM-XXXXXXX',
    where: 'Tag Manager: the ID next to the container name, at the top of the workspace.',
    pattern: /^GTM-[A-Z0-9]{4,12}$/,
    find: /\bGTM-[A-Z0-9]{4,12}\b/i,
    normalize: upper,
  },
  {
    key: 'googleAds',
    group: 'google',
    name: 'Google Ads',
    label: 'Google Ads tag ID',
    placeholder: 'AW-123456789',
    where: 'Google Ads: Tools, Data manager, Google tag. Needed for conversions and remarketing.',
    pattern: /^AW-[0-9]{6,15}$/,
    find: /\bAW-[0-9]{6,15}\b/i,
    normalize: upper,
  },
  {
    key: 'tiktok',
    group: 'tiktok',
    name: 'TikTok Pixel',
    label: 'TikTok Pixel ID',
    placeholder: 'CXXXXXXXXXXXXXXXXXXX',
    where: 'TikTok Ads Manager: Tools, Events, Web events, your pixel. The ID is also in ttq.load("…") in the base code.',
    pattern: /^[A-Z0-9]{15,30}$/,
    find: /(?:ttq\.load\(\s*['"]([A-Z0-9]{15,30})['"])|^\s*([A-Z0-9]{15,30})\s*$/i,
    normalize: upper,
  },
  {
    key: 'linkedin',
    group: 'other',
    name: 'LinkedIn Insight Tag',
    label: 'LinkedIn partner ID',
    placeholder: '1234567',
    where: 'LinkedIn Campaign Manager: Analyze, Insight Tag, Manage Insight Tag.',
    pattern: /^[0-9]{3,12}$/,
    find: /(?:_linkedin_partner_id\s*=\s*['"](\d{3,12})['"])|^\s*(\d{3,12})\s*$/,
    normalize: same,
  },
  {
    key: 'x',
    group: 'other',
    name: 'X (Twitter) Pixel',
    label: 'X Pixel ID',
    placeholder: 'o1abc',
    where: 'X Ads: Tools, Events manager. The ID is also in twq("config", "…") in the base code.',
    pattern: /^[a-z0-9]{4,12}$/,
    find: /(?:twq\(\s*['"]config['"]\s*,\s*['"]([a-z0-9]{4,12})['"])|^\s*([a-z0-9]{4,12})\s*$/i,
    normalize: lower,
  },
  {
    key: 'pinterest',
    group: 'other',
    name: 'Pinterest Tag',
    label: 'Pinterest Tag ID',
    placeholder: '2612345678901',
    where: 'Pinterest Ads: Conversions, Tag manager. The ID is also in pintrk("load", "…").',
    pattern: /^[0-9]{6,20}$/,
    find: /(?:pintrk\(\s*['"]load['"]\s*,\s*['"](\d{6,20})['"])|^\s*(\d{6,20})\s*$/,
    normalize: same,
  },
  {
    key: 'snapchat',
    group: 'other',
    name: 'Snap Pixel',
    label: 'Snap Pixel ID',
    placeholder: '0f8a3c1e-1234-4abc-9def-0123456789ab',
    where: 'Snapchat Ads Manager: Events Manager, your pixel.',
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    find: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
    normalize: lower,
  },
  {
    key: 'clarity',
    group: 'other',
    name: 'Microsoft Clarity',
    label: 'Clarity project ID',
    placeholder: 'abc123xyz0',
    where: 'Clarity: Settings, Overview, Project ID. Records how readers scroll and click (heatmaps).',
    pattern: /^[a-z0-9]{6,16}$/,
    find: /(?:clarity\.ms\/tag\/|"clarity",\s*"script",\s*")([a-z0-9]{6,16})|^\s*([a-z0-9]{6,16})\s*$/i,
    normalize: lower,
  },
  {
    key: 'uet',
    group: 'other',
    name: 'Microsoft Advertising (UET)',
    label: 'Microsoft UET tag ID',
    placeholder: '123456789',
    where: 'Microsoft Advertising: Tools, UET tag. The ID is also ti:"…" in the tag code.',
    pattern: /^[0-9]{5,12}$/,
    find: /(?:ti\s*:\s*['"](\d{5,12})['"])|^\s*(\d{5,12})\s*$/,
    normalize: same,
  },
  {
    key: 'reddit',
    group: 'other',
    name: 'Reddit Pixel',
    label: 'Reddit Pixel ID',
    placeholder: 'a2_abc123def',
    where: 'Reddit Ads: Events Manager. The ID is also in rdt("init", "…").',
    pattern: /^[a-z0-9]{2}_[a-z0-9]{3,30}$/,
    find: /\b([a-z0-9]{2}_[a-z0-9]{3,30})\b/i,
    normalize: lower,
  },
];

export type Tracking = Partial<Record<TrackerKey, string>>;

export const trackerByKey = (key: TrackerKey): Tracker => TRACKERS.find((tracker) => tracker.key === key)!;

/** The stored ID from what was pasted, '' when empty, or null when no ID could be found. */
export function normalizeTrackerId(tracker: Tracker, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const match = tracker.find.exec(trimmed);
  const found = match ? (match.slice(1).find(Boolean) ?? match[0]) : '';
  const id = tracker.normalize(found.trim());
  return tracker.pattern.test(id) ? id : null;
}

/** The IDs that are set, in the order of TRACKERS. */
export function activeTrackers(tracking: Tracking): Tracker[] {
  return TRACKERS.filter((tracker) => Boolean(tracking[tracker.key]));
}

// ---------------------------------------------------------------- domain verification

export type VerificationKey = 'google' | 'bing' | 'meta' | 'pinterest' | 'yandex';

export const VERIFICATIONS: readonly { key: VerificationKey; name: string; meta: string; where: string }[] = [
  {
    key: 'google',
    name: 'Google Search Console',
    meta: 'google-site-verification',
    where: 'Search Console: Add property, URL prefix, HTML tag.',
  },
  { key: 'bing', name: 'Bing Webmaster Tools', meta: 'msvalidate.01', where: 'Bing Webmaster Tools: Add a site, HTML Meta Tag.' },
  {
    key: 'meta',
    name: 'Meta (Facebook and Instagram)',
    meta: 'facebook-domain-verification',
    where: 'Meta Business Settings: Brand safety, Domains, Add, Meta-tag verification.',
  },
  { key: 'pinterest', name: 'Pinterest', meta: 'p:domain_verify', where: 'Pinterest: Settings, Claimed accounts, Websites, Claim, Add HTML tag.' },
  { key: 'yandex', name: 'Yandex Webmaster', meta: 'yandex-verification', where: 'Yandex Webmaster: Add site, Meta tag.' },
];

export type Verification = Partial<Record<VerificationKey, string>>;

const CODE = /^[A-Za-z0-9_.:=+/-]{4,200}$/;

/** The code from a bare value or a pasted `<meta … content="…">` tag; '' when empty, null when it is not a code. */
export function normalizeVerification(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const code = /content\s*=\s*["']([^"']*)["']/i.exec(trimmed)?.[1]?.trim() ?? trimmed;
  return CODE.test(code) ? code : null;
}

/** `<meta name>` → content, for the site's metadata. */
export function verificationTags(verification: Verification): Record<string, string> {
  const tags: Record<string, string> = {};
  for (const item of VERIFICATIONS) {
    const code = verification[item.key];
    if (code) tags[item.meta] = code;
  }
  return tags;
}

// ---------------------------------------------------------------- conversion events

export type EventTrigger = 'article_view' | 'article_read' | 'search' | 'share' | 'sponsor_click';

export type EventSetting = { on: boolean; googleAdsLabel: string; linkedinId: string; xEventId: string };
export type Events = Partial<Record<EventTrigger, EventSetting>>;
/** What the site gets: switched-on events only, without `on`. */
export type SiteEvents = Partial<Record<EventTrigger, Partial<Omit<EventSetting, 'on'>>>>;

export const EVENT_TRIGGERS: readonly { key: EventTrigger; name: string; when: string }[] = [
  { key: 'article_view', name: 'Opens an article', when: 'Once each time a reader opens an article page.' },
  { key: 'article_read', name: 'Reads to the end', when: 'When the end of the article text comes into view.' },
  { key: 'search', name: 'Searches the site', when: 'When a search results page opens, with the words searched for.' },
  { key: 'share', name: 'Shares an article', when: 'When a reader uses Share or Copy link on an article.' },
  { key: 'sponsor_click', name: 'Clicks a sponsor banner', when: 'When a reader clicks one of your sponsor banners.' },
];

export const EVENT_KEYS = EVENT_TRIGGERS.map((trigger) => trigger.key);

export const NO_EVENT: EventSetting = { on: false, googleAdsLabel: '', linkedinId: '', xEventId: '' };

export const EVENT_PATTERNS = {
  googleAdsLabel: /^[A-Za-z0-9_-]{4,40}$/,
  linkedinId: /^[0-9]{3,12}$/,
  xEventId: /^tw-[a-z0-9]{3,12}-[a-z0-9]{3,12}$/,
} as const;

/** The conversion label from `AbC123` or a pasted `AW-123456789/AbC123` (send_to). */
export function normalizeAdsLabel(value: string): string {
  const trimmed = value.trim();
  return /\/([A-Za-z0-9_-]+)\s*['"]?\s*$/.exec(trimmed)?.[1] ?? trimmed;
}
