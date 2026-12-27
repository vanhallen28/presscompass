import { describe, expect, it } from 'vitest';
import { adCookieNames } from '@/components/site/ads/consent';
import { bannerDates, bannerStatus, checkBannerLink, ctr, parseBanner } from '@/modules/ads/banners';
import { eventCalls, sentAs } from '@/modules/ads/events';
import { liveKey } from '@/modules/ads/schedule';
import { normalizeAdsLabel, normalizeTrackerId, normalizeVerification, TRACKERS, trackerByKey, verificationTags } from '@/modules/ads/tracking';
import { bannerFor, hasFill, inlineParagraph, NO_ADS, type SiteAds, slotFor, adsActive } from '@/modules/ads/types';
import { errorSection, parseAdSettings } from '@/modules/ads/validate';

const form = (entries: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
};

describe('pixel and tag IDs', () => {
  it('takes the ID from the bare value or from the pasted install code', () => {
    const id = (key: Parameters<typeof trackerByKey>[0], value: string) => normalizeTrackerId(trackerByKey(key), value);
    expect(id('ga4', ' g-abc1234567 ')).toBe('G-ABC1234567');
    expect(id('ga4', '<script async src="https://www.googletagmanager.com/gtag/js?id=G-ABC1234567"></script>')).toBe('G-ABC1234567');
    expect(id('gtm', "})(window,document,'script','dataLayer','GTM-K9X2PQ');")).toBe('GTM-K9X2PQ');
    expect(id('googleAds', "gtag('config', 'AW-123456789');")).toBe('AW-123456789');
    expect(id('tiktok', "ttq.load('cabcdefghijklmnopqrs'); ttq.page();")).toBe('CABCDEFGHIJKLMNOPQRS');
    expect(id('linkedin', '_linkedin_partner_id = "1234567";')).toBe('1234567');
    expect(id('x', "twq('config','o8XYZ');")).toBe('o8xyz');
    expect(id('pinterest', "pintrk('load', '2612345678901', {em: '<user_email_address>'});")).toBe('2612345678901');
    expect(id('snapchat', "snaptr('init', '0F8A3C1E-1234-4ABC-9DEF-0123456789AB', {});")).toBe('0f8a3c1e-1234-4abc-9def-0123456789ab');
    expect(id('clarity', '})(window, document, "clarity", "script", "abc123xyz0");')).toBe('abc123xyz0');
    expect(id('uet', '{ti:"123456789", enableAutoSpaTracking: true}')).toBe('123456789');
    expect(id('reddit', "rdt('init','a2_abc123def');")).toBe('a2_abc123def');
    expect(id('ga4', '')).toBe('');
    expect(id('ga4', 'UA-12345-1')).toBeNull();
    expect(id('snapchat', 'not an id')).toBeNull();
  });

  it('gives every platform a unique field label and a working example', () => {
    expect(new Set(TRACKERS.map((tracker) => tracker.label)).size).toBe(TRACKERS.length);
    for (const tracker of TRACKERS) expect(normalizeTrackerId(tracker, tracker.placeholder), tracker.key).not.toBeNull();
  });

  it('takes verification codes from a tag or the bare code', () => {
    expect(normalizeVerification('<meta name="google-site-verification" content="aBc-123_xYz" />')).toBe('aBc-123_xYz');
    expect(normalizeVerification(' 0123456789ABCDEF ')).toBe('0123456789ABCDEF');
    expect(normalizeVerification('two words')).toBeNull();
    expect(verificationTags({ google: 'g-code', bing: 'B1', meta: 'm1' })).toEqual({
      'google-site-verification': 'g-code',
      'msvalidate.01': 'B1',
      'facebook-domain-verification': 'm1',
    });
    expect(normalizeAdsLabel("'send_to': 'AW-123456789/AbC-dEf_123'")).toBe('AbC-dEf_123');
    expect(normalizeAdsLabel('AbC-dEf_123')).toBe('AbC-dEf_123');
  });
});

describe('the settings form', () => {
  const base = { privacy_url: '/privacy-policy' };

  it('saves pixels, verification codes and events in their stored form', () => {
    const { values, errors } = parseAdSettings(
      form({
        ...base,
        tracking_ga4: 'g-abc1234567',
        tracking_tiktok: "ttq.load('CABCDEFGHIJKLMNOPQRS');",
        tracking_googleAds: 'AW-123456789',
        verify_google: '<meta name="google-site-verification" content="site-code-1234">',
        event_article_view: 'on',
        event_article_view_ads: 'AW-123456789/AbC-dEf_123',
        event_search: 'on',
      }),
    );
    expect(errors).toEqual({});
    expect(values.tracking).toEqual({ ga4: 'G-ABC1234567', tiktok: 'CABCDEFGHIJKLMNOPQRS', googleAds: 'AW-123456789' });
    expect(values.verification).toEqual({ google: 'site-code-1234' });
    expect(values.events).toEqual({
      article_view: { on: true, googleAdsLabel: 'AbC-dEf_123', linkedinId: '', xEventId: '' },
      search: { on: true, googleAdsLabel: '', linkedinId: '', xEventId: '' },
    });
  });

  it('explains wrong IDs, and IDs for a platform that is not set up', () => {
    const { errors } = parseAdSettings(
      form({
        ...base,
        tracking_ga4: 'UA-1234-1',
        verify_bing: 'two words',
        event_share_linkedin: '987654',
        event_share_x: 'o8abc',
        event_search_ads: 'AbC123',
      }),
    );
    expect(errors['tracking.ga4']).toBe('This is not a Google Analytics 4 measurement ID. It should look like G-XXXXXXXXXX.');
    expect(errors['verify.bing']).toMatch(/Bing Webmaster Tools/);
    expect(errors['event.share.linkedinId']).toMatch(/partner ID under Other platforms first/);
    expect(errors['event.share.xEventId']).toMatch(/tw-o1abc-o2def/);
    expect(errors['event.search.googleAdsLabel']).toMatch(/Google tag ID/);
  });

  it('points each error to its section', () => {
    expect(errorSection('enabled')).toBe('status');
    expect(errorSection('tracking.ga4')).toBe('google');
    expect(errorSection('tracking.tiktok')).toBe('tiktok');
    expect(errorSection('tracking.reddit')).toBe('other');
    expect(errorSection('metaPixelId')).toBe('meta');
    expect(errorSection('headCode')).toBe('code');
    expect(errorSection('event.share.xEventId')).toBe('events');
    expect(errorSection('verify.google')).toBe('verification');
    expect(errorSection('verificationMeta')).toBe('verification');
    expect(errorSection('privacyUrl')).toBe('consent');
    expect(errorSection('adsTxt')).toBe('adsense');
  });
});

describe('conversion events', () => {
  const params = { item: 'rice-prices', section: 'business', title: 'Rice prices' };

  it('sends nothing for an event that is off', () => {
    expect(eventCalls('article_view', params, { tracking: { ga4: 'G-ABC1234' }, metaPixelId: '1', events: {} })).toEqual([]);
  });

  it('gives each platform its own standard or custom event', () => {
    const calls = eventCalls('article_view', params, {
      tracking: {
        ga4: 'G-ABC1234',
        gtm: 'GTM-K9X2',
        googleAds: 'AW-1234567',
        tiktok: 'C'.repeat(20),
        pinterest: '2612345',
        snapchat: 'x',
        reddit: 'a2_abc',
        clarity: 'abc123',
        uet: '12345',
        linkedin: '1234',
        x: 'o8xy',
      },
      metaPixelId: '123456',
      events: { article_view: { googleAdsLabel: 'AbC123', linkedinId: '777', xEventId: 'tw-o8xy-o9ab' } },
    });
    expect(calls).toEqual([
      { fn: 'gtag', args: ['event', 'article_view', { content_type: 'article', item_id: 'rice-prices', section: 'business', send_to: 'G-ABC1234' }] },
      { fn: 'dataLayer', args: [{ event: 'pc_article_view', content_type: 'article', item_id: 'rice-prices', section: 'business' }] },
      { fn: 'gtag', args: ['event', 'conversion', { send_to: 'AW-1234567/AbC123' }] },
      {
        fn: 'fbq',
        args: [
          'track',
          'ViewContent',
          { content_type: 'article', content_ids: ['rice-prices'], content_category: 'business', content_name: 'Rice prices' },
        ],
      },
      { fn: 'ttq', args: ['track', 'ViewContent', { contents: [{ content_id: 'rice-prices', content_name: 'Rice prices' }] }] },
      { fn: 'lintrk', args: ['track', { conversion_id: 777 }] },
      { fn: 'twq', args: ['event', 'tw-o8xy-o9ab', {}] },
      { fn: 'pintrk', args: ['track', 'pagevisit', {}] },
      { fn: 'snaptr', args: ['track', 'VIEW_CONTENT', { item_ids: ['rice-prices'] }] },
      { fn: 'uetq', args: ['event', 'article_view', { event_category: 'reader', event_label: 'rice-prices' }] },
      { fn: 'rdt', args: ['track', 'ViewContent'] },
      { fn: 'clarity', args: ['event', 'article_view'] },
    ]);
  });

  it('uses custom events where a platform has no standard one, and the search words for search', () => {
    const config = { tracking: { tiktok: 'C'.repeat(20), reddit: 'a2_abc' }, metaPixelId: '123456', events: { search: {}, sponsor_click: {} } };
    expect(eventCalls('search', { query: 'nickel exports' }, config)).toEqual([
      { fn: 'fbq', args: ['track', 'Search', { search_string: 'nickel exports' }] },
      { fn: 'ttq', args: ['track', 'Search', { query: 'nickel exports' }] },
      { fn: 'rdt', args: ['track', 'Search'] },
    ]);
    expect(eventCalls('sponsor_click', { bannerId: 'b1', bannerName: 'Bank Nusantara', placement: 'top' }, config)).toEqual([
      { fn: 'fbq', args: ['trackCustom', 'SponsorClick', { content_name: 'Bank Nusantara' }] },
      { fn: 'ttq', args: ['track', 'SponsorClick', { content_name: 'Bank Nusantara' }] },
      { fn: 'rdt', args: ['track', 'Custom', { customEventName: 'SponsorClick' }] },
    ]);
    expect(sentAs('share', { ga4: 'G-ABC1234', snapchat: 'x' }, '1')).toEqual([
      { platform: 'Google Analytics', name: 'share' },
      { platform: 'Meta', name: 'Share' },
      { platform: 'Snapchat', name: 'SHARE' },
    ]);
  });
});

describe('sponsor banners', () => {
  const now = new Date('2026-12-27T08:00:00Z');

  it('knows when a banner is live', () => {
    expect(bannerStatus({ enabled: true, startsAt: null, endsAt: null }, now)).toBe('live');
    expect(bannerStatus({ enabled: false, startsAt: null, endsAt: null }, now)).toBe('off');
    expect(bannerStatus({ enabled: true, startsAt: '2026-12-28T00:00:00Z', endsAt: null }, now)).toBe('scheduled');
    expect(bannerStatus({ enabled: true, startsAt: null, endsAt: '2026-12-27T08:00:00Z' }, now)).toBe('ended');
    expect(bannerDates({ startsAt: '2026-12-01T01:00:00Z', endsAt: '2026-12-31T16:59:00Z' })).toBe('1 Dec 2026 to 31 Dec 2026');
    expect(bannerDates({ startsAt: null, endsAt: null })).toBe('No end date');
    expect(
      liveKey(
        [
          { id: 'b', enabled: true, starts_at: null, ends_at: null },
          { id: 'a', enabled: true, starts_at: '2026-12-20T00:00:00Z', ends_at: null },
          { id: 'c', enabled: true, starts_at: '2026-12-30T00:00:00Z', ends_at: null },
        ],
        now,
      ),
    ).toBe('a,b');
  });

  it('checks the form: name, image, link and dates in WIB', () => {
    const ok = parseBanner(
      form({
        name: ' Bank Nusantara ',
        placement: 'article_rail',
        media_id: '0f8a3c1e-1234-4abc-9def-0123456789ab',
        link_url: 'https://example.com/offer?utm_source=presscompass',
        starts_at: '2026-12-01T08:00',
        ends_at: '2026-12-31T23:59',
        enabled: 'on',
      }),
    );
    expect(ok.errors).toEqual({});
    expect(ok.values).toMatchObject({ name: 'Bank Nusantara', placement: 'article_rail', enabled: true, mobileMediaId: '' });
    expect(ok.startsAt?.toISOString()).toBe('2026-12-01T01:00:00.000Z');
    const bad = parseBanner(
      form({ placement: 'sidebar', link_url: 'javascript:alert(1)', starts_at: '2026-12-31T10:00', ends_at: '2026-12-01T10:00' }),
    );
    expect(Object.keys(bad.errors).sort()).toEqual(['endsAt', 'linkUrl', 'mediaId', 'name', 'placement']);
    expect(checkBannerLink('/partners/bank')).toBe(true);
    expect(checkBannerLink('//evil.example')).toBe(false);
    expect(checkBannerLink('https://localhost')).toBe(false);
    expect(checkBannerLink('https://user:pass@example.com')).toBe(false);
    expect(ctr(0, 0)).toBe('—');
    expect(ctr(400, 9)).toBe('2.3%');
    expect(ctr(50, 10)).toBe('20%');
  });

  it('takes the place of the ad slot in the same place', () => {
    const banner = {
      id: 'b1',
      name: 'Bank',
      placement: 'top' as const,
      link: 'https://example.com',
      image: { publicId: 'p', width: 1456, height: 180, alt: 'Bank', credit: '' },
      mobileImage: null,
      paragraph: 3,
    };
    const slot = { ...NO_ADS, enabled: true }.slots;
    const ads: SiteAds = {
      ...NO_ADS,
      enabled: true,
      banners: [banner, { ...banner, id: 'b2', placement: 'article_inline_1', paragraph: 4 }],
      slots: [
        ...slot,
        {
          placement: 'top',
          kind: 'html',
          adsenseSlot: '',
          adsenseFormat: 'display',
          adsenseLayoutKey: '',
          gptPath: '',
          gptSizes: '',
          html: '<b>ad</b>',
          heightMobile: 90,
          heightDesktop: 90,
          paragraph: 3,
        },
        {
          placement: 'footer',
          kind: 'html',
          adsenseSlot: '',
          adsenseFormat: 'display',
          adsenseLayoutKey: '',
          gptPath: '',
          gptSizes: '',
          html: '<b>ad</b>',
          heightMobile: 90,
          heightDesktop: 90,
          paragraph: 3,
        },
      ],
    };
    expect(bannerFor(ads, 'top')?.id).toBe('b1');
    expect(slotFor(ads, 'top')).toBeUndefined();
    expect(slotFor(ads, 'footer')?.html).toBe('<b>ad</b>');
    expect(hasFill(ads, 'top') && hasFill(ads, 'footer') && !hasFill(ads, 'list')).toBe(true);
    expect(inlineParagraph(ads, 'article_inline_1')).toBe(4);
    expect(bannerFor({ ...ads, enabled: false }, 'top')).toBeUndefined();
    // Banners alone need no consent banner; a pixel does.
    expect(adsActive({ ...NO_ADS, enabled: true, banners: ads.banners })).toBe(false);
    expect(adsActive({ ...NO_ADS, enabled: true, tracking: { ga4: 'G-ABC1234' } })).toBe(true);
  });
});

describe('withdrawing consent', () => {
  it('removes the platforms’ cookies, including ones named per stream', () => {
    const names = adCookieNames('pc_consent=all.1; _ga=GA1.1.1; _ga_ABC123=GS1; _ttp=x; theme=dark; ttcsid_C123=1');
    expect(names).toEqual(expect.arrayContaining(['_ga', '_ga_ABC123', '_ttp', 'ttcsid_C123', '_fbp', '_clck']));
    expect(names).not.toContain('pc_consent');
    expect(names).not.toContain('theme');
  });
});
