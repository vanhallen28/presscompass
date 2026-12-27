import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDatabase, type TestDatabase } from './database';

// v0.6.2: pixels, conversion events, verification codes and sponsor banners (20261227000100_ads_tracking.sql).

const OWNER = '11111111-1111-4111-8111-111111111111';
const STRANGER = '22222222-2222-4222-8222-222222222222';

let db: TestDatabase;
let wide: string;
let narrow: string;

type Banner = {
  id: string;
  name: string;
  placement: string;
  link: string;
  image: { publicId: string } | null;
  mobileImage: unknown;
  paragraph: number;
};
type Ads = {
  enabled: boolean;
  tracking: Record<string, string>;
  verification: Record<string, string>;
  events: Record<string, Record<string, unknown>>;
  banners: Banner[];
};

const siteAds = async () => (await db.as('anon', null, (q) => q<{ ads: Ads }>(`select public.site_ads() as ads`)))[0].ads;
// sponsor_count() as the secret key would call it; the counts stay (no transaction to roll back).
async function count(id: string, kind: string): Promise<boolean> {
  await db.client.query('set role service_role');
  try {
    return (await db.client.query<{ counted: boolean }>(`select public.sponsor_count($1, $2) as counted`, [id, kind])).rows[0].counted;
  } finally {
    await db.client.query('reset role');
  }
}

async function addBanner(values: Record<string, unknown>): Promise<string> {
  const row = { name: 'Bank Nusantara', placement: 'top', media_id: wide, link_url: 'https://example.com/offer', ...values };
  const keys = Object.keys(row);
  const { rows } = await db.client.query<{ id: string }>(
    `insert into public.sponsor_banners (${keys.join(', ')}) values (${keys.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
    Object.values(row),
  );
  return rows[0].id;
}

beforeAll(async () => {
  db = await createTestDatabase();
  const q = db.client;
  await q.query(`insert into auth.users (id, email) values ($1, 'owner@example.com'), ($2, 'stranger@example.com')`, [OWNER, STRANGER]);
  await q.query(`insert into public.staff (user_id) values ($1)`, [OWNER]);
  const media = await q.query<{ id: string }>(
    `insert into public.media (public_id, format, width, height, bytes, alt) values
       ('presscompass/images/banner-wide', 'jpg', 1456, 180, 1, 'Bank Nusantara savings'),
       ('presscompass/images/banner-narrow', 'jpg', 640, 200, 1, 'Bank Nusantara savings')
     returning id`,
  );
  [wide, narrow] = media.rows.map((row) => row.id);
});

afterAll(async () => {
  await db?.close();
});

describe('tracking settings', () => {
  it('accepts well-formed IDs and refuses anything else', async () => {
    const owner = (sql: string) => db.as('authenticated', OWNER, (q) => q(sql));
    await owner(
      `update public.ad_settings set tracking = '{"ga4":"G-ABC1234567","gtm":"GTM-K9X2PQ","googleAds":"AW-123456789","tiktok":"CABCDEFGHIJKLMNOPQRS",
         "linkedin":"1234567","x":"o8xyz","pinterest":"2612345678901","snapchat":"0f8a3c1e-1234-4abc-9def-0123456789ab","clarity":"abc123xyz",
         "uet":"123456789","reddit":"a2_abc123"}'`,
    );
    await owner(`update public.ad_settings set tracking = '{"ga4":""}'`);
    for (const bad of ['{"ga4":"UA-1234-1"}', '{"gtm":"gtm-abc123"}', '{"facebook":"123"}', '{"ga4":1}', '[]', '{"snapchat":"not-a-uuid"}']) {
      await expect(owner(`update public.ad_settings set tracking = '${bad}'`), bad).rejects.toThrow(/check constraint/);
    }
  });

  it('checks verification codes and conversion events', async () => {
    const owner = (sql: string) => db.as('authenticated', OWNER, (q) => q(sql));
    await owner(`update public.ad_settings set verification = '{"google":"aBc-123_xYz","bing":"0123456789ABCDEF","meta":"abc123def456"}'`);
    await expect(owner(`update public.ad_settings set verification = '{"google":"<meta name=x>"}'`)).rejects.toThrow(/check constraint/);
    await expect(owner(`update public.ad_settings set verification = '{"apple":"abcd1234"}'`)).rejects.toThrow(/check constraint/);
    await owner(
      `update public.ad_settings set events = '{"article_view":{"on":true,"googleAdsLabel":"AbC-dEf_123","linkedinId":"987654","xEventId":"tw-o8xyz-o8abc"},"search":{"on":false}}'`,
    );
    for (const bad of [
      '{"purchase":{"on":true}}',
      '{"search":{"on":"yes"}}',
      '{"search":{"on":true,"value":5}}',
      '{"share":{"on":true,"xEventId":"o8abc"}}',
      '{"share":{"on":true,"linkedinId":"12ab"}}',
    ]) {
      await expect(owner(`update public.ad_settings set events = '${bad}'`), bad).rejects.toThrow(/check constraint/);
    }
  });

  it('gives readers pixels and switched-on events only while ads are on, and verification codes always', async () => {
    await db.client.query(
      `update public.ad_settings set tracking = '{"ga4":"G-ABC1234567","tiktok":"CABCDEFGHIJKLMNOPQRS"}',
         verification = '{"google":"site-code-1234"}',
         events = '{"article_view":{"on":true,"googleAdsLabel":"AbC-dEf_123"},"search":{"on":false},"share":{"on":true}}', enabled = false`,
    );
    const off = await siteAds();
    expect(off).toMatchObject({ enabled: false, tracking: {}, events: {}, banners: [], verification: { google: 'site-code-1234' } });

    await db.client.query(`update public.ad_settings set enabled = true`);
    const on = await siteAds();
    expect(on.tracking).toEqual({ ga4: 'G-ABC1234567', tiktok: 'CABCDEFGHIJKLMNOPQRS' });
    expect(on.events).toEqual({ article_view: { googleAdsLabel: 'AbC-dEf_123' }, share: {} });
    await db.client.query(`update public.ad_settings set enabled = false`);
  });
});

describe('sponsor banners', () => {
  it('belongs to staff: readers and other signed-in users cannot see or change banners or their numbers', async () => {
    const id = await addBanner({ name: 'Hidden check' });
    await expect(db.as('anon', null, (q) => q(`select * from public.sponsor_banners`))).rejects.toThrow(/permission denied/);
    await expect(db.as('anon', null, (q) => q(`select * from public.sponsor_stats`))).rejects.toThrow(/permission denied/);
    expect(await db.as('authenticated', STRANGER, (q) => q(`select id from public.sponsor_banners`))).toEqual([]);
    expect(await db.as('authenticated', STRANGER, (q) => q(`update public.sponsor_banners set enabled = false returning id`))).toEqual([]);
    expect(await db.as('authenticated', OWNER, (q) => q(`select id from public.sponsor_banners where id = $1`, [id]))).toHaveLength(1);
    await expect(
      db.as('authenticated', OWNER, (q) => q(`insert into public.sponsor_stats (banner_id, day, views) values ($1, current_date, 100)`, [id])),
    ).rejects.toThrow(/permission denied/);
    await expect(db.as('authenticated', OWNER, (q) => q(`select public.sponsor_count($1, 'view')`, [id]))).rejects.toThrow(/permission denied/);
    await expect(db.as('anon', null, (q) => q(`select public.sponsor_report(current_date - 7, current_date)`))).rejects.toThrow(
      /permission denied|not_staff/,
    );
    await db.client.query(`delete from public.sponsor_banners where id = $1`, [id]);
  });

  it('lets staff add, change and remove banners, with checks on links and dates', async () => {
    const created = await db.as('authenticated', OWNER, (q) =>
      q<{ id: string }>(
        `insert into public.sponsor_banners (name, placement, media_id, mobile_media_id, link_url) values ('Staff banner', 'footer', $1, $2, '/partners') returning id`,
        [wide, narrow],
      ),
    );
    expect(created).toHaveLength(1);
    const insert = (link: string, extra = '') =>
      db.client.query(
        `insert into public.sponsor_banners (name, placement, media_id, link_url${extra ? ', starts_at, ends_at' : ''}) values ('x', 'top', $1, $2${extra})`,
        [wide, link],
      );
    await expect(insert('javascript:alert(1)')).rejects.toThrow(/check constraint/);
    await expect(insert('https://example.com', `, now(), now() - interval '1 day'`)).rejects.toThrow(/check constraint/);
    await expect(
      db.client.query(`insert into public.sponsor_banners (name, placement, media_id, link_url) values ('x', 'sidebar', $1, '/a')`, [wide]),
    ).rejects.toThrow(/check constraint/);
  });

  it('shows readers the live banner of each place, the newest first, only while ads are on', async () => {
    await db.client.query(`delete from public.sponsor_banners`);
    await addBanner({ name: 'Older', starts_at: new Date(Date.now() - 3 * 864e5) });
    const newer = await addBanner({ name: 'Newer', starts_at: new Date(Date.now() - 864e5), mobile_media_id: narrow });
    await addBanner({ name: 'Scheduled', starts_at: new Date(Date.now() + 864e5) });
    await addBanner({ name: 'Ended', placement: 'footer', starts_at: new Date(Date.now() - 5 * 864e5), ends_at: new Date(Date.now() - 864e5) });
    await addBanner({ name: 'Switched off', placement: 'list', enabled: false });
    const inline = await addBanner({ name: 'Inline', placement: 'article_inline_2' });

    expect((await siteAds()).banners).toEqual([]);
    await db.client.query(`update public.ad_settings set enabled = true`);
    const { banners } = await siteAds();
    expect(banners.map((banner) => `${banner.placement}:${banner.name}`)).toEqual(['article_inline_2:Inline', 'top:Newer']);
    expect(banners.find((banner) => banner.id === newer)).toMatchObject({
      link: 'https://example.com/offer',
      image: { publicId: 'presscompass/images/banner-wide', width: 1456, height: 180, alt: 'Bank Nusantara savings' },
      mobileImage: { publicId: 'presscompass/images/banner-narrow' },
      paragraph: 3,
    });
    expect(banners.find((banner) => banner.id === inline)?.paragraph).toBe(8);
    expect(banners.find((banner) => banner.id === inline)?.mobileImage).toBeNull();
  });

  it('counts views and clicks per day for live banners only, and reports them to staff', async () => {
    const [live] = (await siteAds()).banners.filter((banner) => banner.placement === 'top');
    const ended = (await db.client.query<{ id: string }>(`select id from public.sponsor_banners where name = 'Ended'`)).rows[0].id;
    for (const kind of ['view', 'view', 'view', 'click']) expect(await count(live.id, kind)).toBe(true);
    expect(await count(ended, 'view')).toBe(false);
    expect(await count(live.id, 'hover')).toBe(false);

    await db.client.query(`update public.ad_settings set enabled = false`);
    expect(await count(live.id, 'view')).toBe(false);
    await db.client.query(`update public.ad_settings set enabled = true`);

    const [{ report }] = await db.as('authenticated', OWNER, (q) =>
      q<{ report: { banners: { name: string; views: number; clicks: number }[]; days: { day: string; views: number; clicks: number }[] } }>(
        `select public.sponsor_report(((now() at time zone 'Asia/Jakarta')::date - 6), (now() at time zone 'Asia/Jakarta')::date) as report`,
      ),
    );
    expect(report.banners[0]).toMatchObject({ name: 'Newer', views: 3, clicks: 1 });
    expect(report.banners.find((banner) => banner.name === 'Ended')).toMatchObject({ views: 0, clicks: 0 });
    expect(report.days).toHaveLength(7);
    expect(report.days.at(-1)).toMatchObject({ views: 3, clicks: 1 });
    await expect(db.as('authenticated', OWNER, (q) => q(`select public.sponsor_report(current_date, current_date - 1)`))).rejects.toThrow(
      /bad_range/,
    );
  });

  it('counts banner images as used, so the media library cannot delete them', async () => {
    const [{ uses }] = await db.as('authenticated', OWNER, (q) =>
      q<{ uses: { kind: string; title: string; role: string }[] }>(`select public.media_usage($1) as uses`, [narrow]),
    );
    expect(uses).toEqual([expect.objectContaining({ kind: 'banner', title: 'Newer', role: 'banner' })]);
    const [{ list }] = await db.as('authenticated', OWNER, (q) =>
      q<{ list: { rows: { id: string; uses: number }[] } }>(`select public.newsroom_media(null, 10, 0) as list`),
    );
    expect(list.rows.find((row) => row.id === wide)?.uses).toBeGreaterThan(1);
    await expect(db.client.query(`delete from public.media where id = $1`, [narrow])).rejects.toThrow(/foreign key/);
  });

  it('can be applied again without errors (pasted in the SQL editor, then pushed)', async () => {
    const sql = readFileSync(join(__dirname, '..', '..', 'supabase', 'migrations', '20261227000100_ads_tracking.sql'), 'utf8');
    await db.client.query(sql);
    expect((await siteAds()).banners.length).toBeGreaterThan(0);
  });
});
