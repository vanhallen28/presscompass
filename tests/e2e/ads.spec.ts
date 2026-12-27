import { expect, type Page, test } from '@playwright/test';
import { expectNoAxeViolations, revalidateSite, seedArticle, seedMedia, seedTaxonomy, signIn, slugFor, sql, unique } from './helpers';

// Ads, pixels, conversion events, sponsor banners, consent and ads.txt. Runs in the `ads` project after every other
// test, because switching ads on changes all site pages; the tests here run one after the other for the same reason.
// No ad or tracking platform is ever reached: their scripts are answered with small stand-ins.

test.describe.configure({ mode: 'serial' });

const GOOGLE = /googlesyndication\.com|doubleclick\.net|connect\.facebook\.net|googletagmanager\.com|analytics\.tiktok\.com|redditstatic\.com/;

const STUBS: [RegExp, string][] = [
  [/adsbygoogle\.js/, 'window.__adsense = (window.__adsense || 0) + 1;'],
  [
    /gpt\.js/,
    `(function(){var g=window.googletag,q=g.cmd;g.cmd={push:function(f){f()}};
      g.pubads=function(){return {}};g.enableServices=function(){};g.destroySlots=function(){};
      g.defineSlot=function(p,s,id){window.__gptSlots=(window.__gptSlots||[]).concat([p]);return {addService:function(){return this}}};
      g.display=function(id){document.getElementById(id).textContent='GPT unit '+id};q.forEach(function(f){f()});})();`,
  ],
  [/fbevents\.js/, 'window.__metaPixel = true;'],
];

async function stubNetworks(page: Page) {
  const requests: string[] = [];
  await page.route(GOOGLE, (route) => {
    const url = route.request().url();
    requests.push(url);
    const stub = STUBS.find(([pattern]) => pattern.test(url));
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: stub?.[1] ?? '' });
  });
  return requests;
}

const PARAGRAPHS = Array.from({ length: 7 }, (_, index) => ({
  type: 'paragraph',
  content: [{ type: 'text', text: `Paragraph ${index + 1}. ${'The harvest moved prices across Java and Sumatra this week. '.repeat(4).trim()}` }],
}));

const tab = (page: Page, name: string | RegExp) => page.getByRole('tab', { name });
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true }).click();
const LIVE = /· live on the site$/;
const OFF = /· ads and tracking are off on the site$/;

async function saveSlot(page: Page, name: string, fill: (page: Page) => Promise<void>) {
  await page.goto('/newsroom/ads#adsense');
  await page.getByRole('link', { name }).click();
  await page.getByRole('checkbox', { name: 'Show this slot' }).check();
  await fill(page);
  await page.getByRole('button', { name: 'Save slot' }).click();
  await expect(page.getByRole('main').getByText('Slot saved.')).toBeVisible();
}

test('sets up ads in the Newsroom, then shows them only after the reader accepts', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signIn(page, '/newsroom/ads');
  const main = page.getByRole('main');

  const master = page.getByRole('switch', { name: 'Turn on ads and tracking on the site' });
  await master.check();
  await save(page);
  await expect(main.getByText(/Add the privacy policy link/).first()).toBeVisible();
  await expect(tab(page, 'Status')).toHaveAttribute('aria-selected', 'true');

  // One Save keeps what was typed in several sections.
  await tab(page, 'Cookie consent').click();
  await page.getByRole('textbox', { name: 'Privacy policy link' }).fill('/privacy-policy');
  await tab(page, 'Google AdSense').click();
  await page.getByRole('textbox', { name: 'Publisher ID' }).fill('pub-1234567890123456');
  await page.getByRole('textbox', { name: 'Other lines' }).fill('adsterra.com, 98765, DIRECT');
  await tab(page, /^Meta/).click();
  await page.getByRole('textbox', { name: 'Meta Pixel ID' }).fill('123456789012345');
  await tab(page, 'Custom code').click();
  await page.getByRole('textbox', { name: 'Code for the <head>' }).fill('<script>window.__headCode = (window.__headCode || 0) + 1;</script>');
  await tab(page, 'Domain verification').click();
  await page.getByRole('textbox', { name: 'Other verification tags' }).fill('<meta name="adnetwork-verification" content="e2e-check">');
  await expect(main.getByText('You have changes that are not saved yet')).toBeVisible();
  await save(page);
  await expect(main.getByText(LIVE)).toBeVisible();
  await expect(tab(page, 'Domain verification')).toHaveAttribute('aria-selected', 'true');
  // The open section is kept in the address, so a reload comes back to it.
  await page.reload();
  await expect(tab(page, 'Domain verification')).toHaveAttribute('aria-selected', 'true');
  await tab(page, 'Status').click();
  await expect(master).toBeChecked();
  await tab(page, 'Google AdSense').click();
  await expect(page.getByRole('textbox', { name: 'Publisher ID' })).toHaveValue('ca-pub-1234567890123456');
  await expectNoAxeViolations(page);

  await saveSlot(page, 'Below the header', async (p) => {
    await p.getByRole('combobox', { name: 'Ad code' }).selectOption('adsense');
    await p.getByRole('textbox', { name: 'Ad unit number (data-ad-slot)' }).fill('data-ad-slot="1111111111"');
  });
  await saveSlot(page, 'In the article, first', async (p) => {
    await p.getByRole('combobox', { name: 'Ad code' }).selectOption('html');
    await p.getByRole('textbox', { name: 'Ad code' }).fill('<a href="https://example.com/sponsor">Sponsor banner</a>');
    await p.getByRole('spinbutton', { name: 'After paragraph' }).fill('2');
  });
  await saveSlot(page, 'After the article', async (p) => {
    await p.getByRole('combobox', { name: 'Ad code' }).selectOption('gpt');
    await p.getByRole('textbox', { name: 'Ad unit path' }).fill('/1234567/presscompass/end');
    await p.getByRole('textbox', { name: 'Sizes' }).fill('300x250, 336x280');
  });
  await expect(main.getByRole('row', { name: /Below the header.*AdSense display \(responsive\), unit 1111111111.*On/ })).toBeVisible();

  const { section } = await seedTaxonomy('Ads');
  const title = unique('Ads story');
  await seedArticle({ title, ready: true, status: 'published', sectionId: section.id, body: { type: 'doc', content: PARAGRAPHS } });
  await revalidateSite();
  const href = `/${section.slug}/${slugFor(title)}`;

  // A new reader: nothing from Google or Meta, no slots, the banner with two equal choices.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const reader = await context.newPage();
  const requests = await stubNetworks(reader);
  await expect(async () => {
    await reader.goto(href);
    await expect(reader.locator('aside[data-placement="article_inline_1"]')).toHaveCount(1);
  }).toPass({ timeout: 20_000 });
  const banner = reader.getByRole('region', { name: 'Cookies on PressCompass' });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('link', { name: 'Privacy policy' })).toHaveAttribute('href', '/privacy-policy');
  await expect(reader.locator('aside[data-placement]').first()).toBeHidden();
  await expectNoAxeViolations(reader);
  expect(requests).toEqual([]);
  expect(await reader.evaluate(() => (window as unknown as { __headCode?: number }).__headCode)).toBeUndefined();

  // Accept all: the scripts load once, the slots appear and fill as they come into view.
  await banner.getByRole('button', { name: 'Accept all' }).click();
  await expect(banner).toBeHidden();
  await expect(reader.locator('aside[data-placement="top"]')).toBeVisible();
  await expect(
    reader.locator('aside[data-placement="top"] ins.adsbygoogle[data-ad-slot="1111111111"][data-ad-client="ca-pub-1234567890123456"]'),
  ).toHaveCount(1);
  await expect.poll(() => requests.some((url) => url.includes('adsbygoogle.js?client=ca-pub-1234567890123456'))).toBe(true);
  await expect.poll(() => reader.evaluate(() => (window as unknown as { __headCode?: number }).__headCode)).toBe(1);
  await expect
    .poll(() => reader.evaluate(() => (window as unknown as { fbq?: { queue?: unknown[][] } }).fbq?.queue?.map((call) => call.join(':'))))
    .toEqual(expect.arrayContaining(['init:123456789012345', 'track:PageView']));

  const inline = reader.locator('aside[data-placement="article_inline_1"]');
  await inline.scrollIntoViewIfNeeded();
  await expect(inline.frameLocator('iframe').getByRole('link', { name: 'Sponsor banner' })).toBeVisible();
  // After the second paragraph of text.
  expect(
    await reader.evaluate(() => document.querySelector('aside[data-placement="article_inline_1"]')?.previousElementSibling?.textContent ?? ''),
  ).toMatch(/^Paragraph 2\./);
  const end = reader.locator('aside[data-placement="article_end"]');
  await end.scrollIntoViewIfNeeded();
  await expect(end).toContainText('GPT unit pc-gpt-article_end');
  expect(await reader.evaluate(() => (window as unknown as { __gptSlots?: string[] }).__gptSlots)).toEqual(['/1234567/presscompass/end']);
  expect(await reader.evaluate(() => document.cookie)).toContain('pc_consent=all.1');

  // The choice is remembered; Cookie settings brings the banner back and Necessary only stops everything.
  await reader.reload();
  await expect(banner).toBeHidden();
  await expect(reader.locator('aside[data-placement="top"]')).toBeVisible();
  await reader.getByRole('button', { name: 'Cookie settings' }).click();
  await expect(banner).toBeVisible();
  const before = requests.length;
  await Promise.all([reader.waitForEvent('load'), banner.getByRole('button', { name: 'Necessary only' }).click()]);
  await expect(reader.locator('aside[data-placement="top"]')).toBeHidden();
  await expect(banner).toBeHidden();
  expect(await reader.evaluate(() => document.cookie)).toContain('pc_consent=necessary.1');
  expect(requests.length).toBe(before);
  await context.close();

  // Verification for networks, also in the page source.
  const html = await (await page.request.get(href)).text();
  expect(html).toContain('<meta name="google-adsense-account" content="ca-pub-1234567890123456"/>');
  expect(html).toContain('<meta name="adnetwork-verification" content="e2e-check"/>');
  await expect(async () => {
    const adsTxt = await page.request.get('/ads.txt');
    expect(adsTxt.headers()['content-type']).toContain('text/plain');
    expect(await adsTxt.text()).toBe('google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\nadsterra.com, 98765, DIRECT\n');
  }).toPass({ timeout: 20_000 });

  // Switching ads off removes the slots and the banner, but keeps verification and ads.txt.
  await page.goto('/newsroom/ads');
  await master.uncheck();
  await save(page);
  await expect(main.getByText(OFF)).toBeVisible();
  await expect(async () => {
    const source = await (await page.request.get(href)).text();
    expect(source).not.toContain('data-placement=');
    expect(source).not.toContain('data-consent-banner');
    expect(source).toContain('google-adsense-account');
  }).toPass({ timeout: 20_000 });
});

test('sets up pixels, conversion events and a sponsor banner that is counted without cookies', async ({ page, browser }) => {
  test.setTimeout(150_000);
  const alt = unique('Bank Nusantara savings, 3 per cent a year');
  await seedMedia(alt);
  const bannerName = unique('Bank Nusantara December');
  await signIn(page, '/newsroom/ads');
  const main = page.getByRole('main');

  // A wrong ID: nothing is saved, the Google section opens with the problem marked.
  await tab(page, /^Google: Analytics/).click();
  const ga4 = page.getByRole('textbox', { name: 'Google Analytics 4 measurement ID' });
  await ga4.fill('UA-1234-1');
  await tab(page, 'Status').click();
  await save(page);
  await expect(main.getByText('Not saved. Check the fields marked in red.')).toBeVisible();
  await expect(tab(page, /^Google: Analytics/)).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, /^Google: Analytics/)).toContainText('1 problem');
  await expect(main.getByText('This is not a Google Analytics 4 measurement ID. It should look like G-XXXXXXXXXX.')).toBeVisible();

  // The IDs can be pasted inside the platforms' install code.
  await ga4.fill('<script async src="https://www.googletagmanager.com/gtag/js?id=G-E2ETEST01"></script>');
  await tab(page, 'TikTok').click();
  await page.getByRole('textbox', { name: 'TikTok Pixel ID' }).fill("ttq.load('CE2ETESTPIXEL000001'); ttq.page();");
  await tab(page, 'Other platforms').click();
  await page.getByRole('textbox', { name: 'Reddit Pixel ID' }).fill('a2_e2etest');
  await tab(page, 'Conversion events').click();
  await page.getByRole('checkbox', { name: 'Opens an article' }).check();
  await page.getByRole('checkbox', { name: 'Clicks a sponsor banner' }).check();
  await tab(page, 'Domain verification').click();
  await page.getByRole('textbox', { name: 'Google Search Console code' }).fill('<meta name="google-site-verification" content="e2e-site-code">');
  await tab(page, 'Status').click();
  await page.getByRole('switch', { name: 'Turn on ads and tracking on the site' }).check();
  await save(page);
  await expect(main.getByText(LIVE)).toBeVisible();
  await tab(page, /^Google: Analytics/).click();
  await expect(ga4).toHaveValue('G-E2ETEST01');
  await tab(page, 'Conversion events').click();
  await expect(main.getByText('Google Analytics article_view')).toBeVisible();
  await expect(main.getByText('TikTok ViewContent')).toBeVisible();
  await tab(page, 'Status').click();
  await expect(main.getByRole('listitem').filter({ hasText: 'Other platforms' })).toContainText('Reddit Pixel');

  // A sponsor banner below the header, where the AdSense slot of the first test is.
  await tab(page, 'Sponsor banners').click();
  await page.getByRole('link', { name: 'Add banner' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill(bannerName);
  await page.getByRole('combobox', { name: 'Place on the site' }).selectOption('top');
  await page.getByRole('textbox', { name: 'Link' }).fill('ftp://example.com');
  await page.getByRole('button', { name: 'Add banner' }).click();
  await expect(main.getByText('Choose the banner image.')).toBeVisible();
  await expect(main.getByText(/Use a full address that starts with https:/)).toBeVisible();
  await page.getByRole('textbox', { name: 'Link' }).fill('https://example.com/bank-offer');
  await page.getByRole('button', { name: 'Choose banner image' }).click();
  const picker = page.getByRole('dialog', { name: 'Banner image' });
  await picker.getByRole('searchbox', { name: 'Search the media library' }).fill(alt);
  await picker.getByRole('button', { name: 'Search' }).click();
  await picker.getByRole('button', { name: alt }).click();
  await picker.getByRole('button', { name: 'Use this image' }).click();
  await expect(main.getByText(`Alt text: ${alt}`)).toBeVisible();
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Add banner' }).click();
  await expect(main.getByText('Banner added.')).toBeVisible();
  await expect(tab(page, 'Sponsor banners')).toHaveAttribute('aria-selected', 'true');
  await expect(main.getByRole('row', { name: new RegExp(`${bannerName}.*Below the header.*Live`) })).toBeVisible();
  const [{ id: bannerId }] = await sql<{ id: string }>(`select id from public.sponsor_banners where name = $1`, [bannerName]);

  const { section } = await seedTaxonomy('Pixels');
  const title = unique('Pixels story');
  await seedArticle({ title, ready: true, status: 'published', sectionId: section.id, body: { type: 'doc', content: PARAGRAPHS } });
  await revalidateSite();
  const href = `/${section.slug}/${slugFor(title)}`;

  // A new reader sees the banner straight away (no cookies needed), but no pixel loads before they accept.
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.route(/^https:\/\/example\.com\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Offer</title>' }));
  const reader = await context.newPage();
  const requests = await stubNetworks(reader);
  await expect(async () => {
    await reader.goto(href);
    await expect(reader.getByRole('complementary', { name: 'Sponsored' })).toBeVisible();
  }).toPass({ timeout: 20_000 });
  const sponsor = reader.getByRole('complementary', { name: 'Sponsored' });
  await expect(sponsor.getByRole('link', { name: alt })).toHaveAttribute('rel', 'sponsored noopener');
  await expect(reader.locator('aside[data-placement="top"]')).toHaveCount(0);
  await expect
    .poll(
      async () =>
        (await sql<{ views: number }>(`select coalesce(sum(views), 0)::int as views from public.sponsor_stats where banner_id = $1`, [bannerId]))[0]
          .views,
    )
    .toBeGreaterThan(0);
  expect(requests).toEqual([]);
  await expectNoAxeViolations(reader);

  // Accept all: Google Analytics, TikTok and Reddit load, with the page view and the article as a conversion event.
  await reader.getByRole('region', { name: 'Cookies on PressCompass' }).getByRole('button', { name: 'Accept all' }).click();
  await expect.poll(() => requests.some((url) => url.includes('googletagmanager.com/gtag/js?id=G-E2ETEST01'))).toBe(true);
  await expect.poll(() => requests.some((url) => url.includes('analytics.tiktok.com/i18n/pixel/events.js?sdkid=CE2ETESTPIXEL000001'))).toBe(true);
  const calls = () =>
    reader.evaluate(() => {
      const w = window as unknown as { dataLayer?: ArrayLike<unknown>[]; ttq?: unknown[][]; rdt?: { callQueue: ArrayLike<unknown>[] } };
      const text = (entry: ArrayLike<unknown>) =>
        Array.from(entry)
          .filter((part) => typeof part === 'string')
          .join(':');
      return {
        google: (w.dataLayer ?? []).map(text),
        tiktok: (w.ttq ?? []).filter(Array.isArray).map(text),
        reddit: (w.rdt?.callQueue ?? []).map(text),
      };
    });
  await expect.poll(calls).toEqual({
    google: expect.arrayContaining(['config:G-E2ETEST01', 'event:article_view']),
    tiktok: expect.arrayContaining(['page', 'track:ViewContent']),
    reddit: expect.arrayContaining(['init:a2_e2etest', 'track:PageVisit', 'track:ViewContent']),
  });

  // A click opens the sponsor's page, is counted, and goes to the pixels as a conversion.
  const [popup] = await Promise.all([context.waitForEvent('page'), sponsor.getByRole('link', { name: alt }).click()]);
  await popup.close();
  await expect.poll(async () => (await calls()).google).toEqual(expect.arrayContaining(['event:select_promotion']));
  await expect.poll(async () => (await calls()).reddit).toEqual(expect.arrayContaining(['track:Custom']));
  await expect
    .poll(
      async () =>
        (
          await sql<{ clicks: number }>(`select coalesce(sum(clicks), 0)::int as clicks from public.sponsor_stats where banner_id = $1`, [bannerId])
        )[0].clicks,
    )
    .toBe(1);
  await context.close();

  // The verification code is in the page source; the report shows the numbers.
  expect(await (await page.request.get(href)).text()).toContain('<meta name="google-site-verification" content="e2e-site-code"/>');
  await page.goto('/newsroom/ads/report?days=7');
  await expect(main.getByRole('row', { name: new RegExp(`${bannerName}.*Live`) })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Open Google Analytics' })).toHaveAttribute('href', 'https://analytics.google.com/');
  await expectNoAxeViolations(page);

  // Ended banners leave the site; ads go off again for the tests that follow.
  await page.goto(`/newsroom/ads/banners/${bannerId}`);
  await page.getByRole('checkbox', { name: 'Show this banner' }).uncheck();
  await page.getByRole('button', { name: 'Save banner' }).click();
  await expect(main.getByRole('row', { name: new RegExp(`${bannerName}.*Off`) })).toBeVisible();
  await page.goto('/newsroom/ads');
  await page.getByRole('switch', { name: 'Turn on ads and tracking on the site' }).uncheck();
  await save(page);
  await expect(main.getByText(OFF)).toBeVisible();
});
