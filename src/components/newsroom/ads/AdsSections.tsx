'use client';

import Link from 'next/link';
import { ButtonLink } from '@/components/ds/Button';
import { CloudImage } from '@/components/media/CloudImage';
import type { BannerStatus } from '@/modules/ads/banners';
import { sentAs } from '@/modules/ads/events';
import { EVENT_TRIGGERS, NO_EVENT, TRACKERS, type Tracker, VERIFICATIONS } from '@/modules/ads/tracking';
import type { AdSettings } from '@/modules/ads/types';
import type { Errors } from '@/modules/ads/validate';
import { adsenseAdsTxtLine } from '@/modules/ads/validate';
import type { MediaItem } from '@/modules/media/types';
import { CheckboxField, TextArea, TextField } from '../Field';
import { ui } from '../ui';
import styles from './panel.module.css';
import type { AdSectionKey } from './sections';

// The body of each section of the Ads & tracking panel. Every section is rendered (hidden when not open), so one Save
// sends all of them. Field names match parseAdSettings() in src/modules/ads/validate.ts.

export type SlotItem = { placement: string; name: string; where: string; code: string; phones: string; wide: string; enabled: boolean };

export type BannerItem = {
  id: string;
  name: string;
  placementName: string;
  status: BannerStatus;
  statusLabel: string;
  dates: string;
  views: number;
  clicks: number;
  ctr: string;
  thumb: MediaItem | null;
};

export type PanelData = { slots: SlotItem[]; banners: BannerItem[]; migrationMissing: boolean };

type Props = {
  section: AdSectionKey;
  uid: string;
  values: AdSettings;
  errors: Errors;
  data: PanelData;
  open: (key: AdSectionKey) => void;
};

function TrackerField({ tracker, uid, values, errors }: { tracker: Tracker; uid: string; values: AdSettings; errors: Errors }) {
  return (
    <TextField
      id={`${uid}-${tracker.key}`}
      name={`tracking_${tracker.key}`}
      label={tracker.label}
      optional
      defaultValue={values.tracking[tracker.key] ?? ''}
      error={errors[`tracking.${tracker.key}`]}
      placeholder={tracker.placeholder}
      hint={tracker.where}
      mono
      spellCheck={false}
      autoComplete="off"
    />
  );
}

const trackers = (group: Tracker['group']) => TRACKERS.filter((tracker) => tracker.group === group);

export function SectionBody(props: Props) {
  switch (props.section) {
    case 'status':
      return <StatusSection {...props} />;
    case 'google':
      return <GoogleSection {...props} />;
    case 'meta':
      return <MetaSection {...props} />;
    case 'tiktok':
      return <TikTokSection {...props} />;
    case 'other':
      return <OtherSection {...props} />;
    case 'code':
      return <CodeSection {...props} />;
    case 'events':
      return <EventsSection {...props} />;
    case 'verification':
      return <VerificationSection {...props} />;
    case 'consent':
      return <ConsentSection {...props} />;
    case 'adsense':
      return <AdsenseSection {...props} />;
    case 'banners':
      return <BannersSection {...props} />;
  }
}

// ---------------------------------------------------------------- Status

function StatusSection({ uid, values, errors, data, open }: Props) {
  const t = values.tracking;
  const others = trackers('other').filter((tracker) => t[tracker.key]);
  const eventsOn = EVENT_TRIGGERS.filter((trigger) => values.events[trigger.key]?.on).length;
  const slotsOn = data.slots.filter((slot) => slot.enabled).length;
  const live = data.banners.filter((banner) => banner.status === 'live').length;
  const scheduled = data.banners.filter((banner) => banner.status === 'scheduled').length;
  const rows: { name: string; value: string; section: AdSectionKey }[] = [
    { name: 'Google Analytics 4', value: t.ga4 ?? '', section: 'google' },
    { name: 'Google Tag Manager', value: t.gtm ?? '', section: 'google' },
    { name: 'Google Ads', value: t.googleAds ?? '', section: 'google' },
    { name: 'Meta Pixel', value: values.metaPixelId, section: 'meta' },
    { name: 'TikTok Pixel', value: t.tiktok ?? '', section: 'tiktok' },
    { name: 'Other platforms', value: others.map((tracker) => tracker.name).join(', '), section: 'other' },
    {
      name: 'Custom code',
      value: [values.headCode && 'code in <head>', values.bodyCode && 'code at the end of <body>'].filter(Boolean).join(', '),
      section: 'code',
    },
    { name: 'Conversion events', value: eventsOn ? `${eventsOn} of ${EVENT_TRIGGERS.length} on` : '', section: 'events' },
    {
      name: 'Google AdSense',
      value: [
        values.adsenseClient,
        values.adsenseClient && values.adsenseAuto && 'Auto ads',
        slotsOn && `${slotsOn} of ${data.slots.length} slots on`,
      ]
        .filter(Boolean)
        .join(' · '),
      section: 'adsense',
    },
    {
      name: 'Sponsor banners',
      value: data.banners.length ? `${live} live, ${scheduled} scheduled, ${data.banners.length} in all` : '',
      section: 'banners',
    },
    {
      name: 'Cookie banner',
      value: values.consentRequired ? 'Asks readers first' : 'Off: everything loads for every reader',
      section: 'consent',
    },
  ];

  return (
    <>
      <div className={styles.card}>
        {errors.enabled && <p className={styles.warning}>{errors.enabled}</p>}
        <div className={styles.switchRow}>
          <input
            id={`${uid}-enabled`}
            name="enabled"
            type="checkbox"
            role="switch"
            className={styles.switch}
            defaultChecked={values.enabled}
            aria-describedby={`${uid}-enabled-hint`}
          />
          <label htmlFor={`${uid}-enabled`} className={styles.switchLabel}>
            Turn on ads and tracking on the site
          </label>
          <p id={`${uid}-enabled-hint`} className={styles.switchHint}>
            Turn it off to pause everything without deleting your settings. Verification codes and ads.txt stay on, so networks can still check the
            site.
          </p>
        </div>
        {!values.privacyUrl && (
          <p className={styles.warning}>
            Add your privacy policy link under{' '}
            <button type="button" className={styles.linkButton} onClick={() => open('consent')}>
              Cookie consent
            </button>{' '}
            before turning this on. Google, Meta and AdSense require one.
          </p>
        )}
      </div>
      <div className={styles.card}>
        <h3 className={styles.cardTitle}>What runs on the site</h3>
        <ul className={styles.summary}>
          {rows.map((row) => (
            <li key={row.name}>
              <span>
                <span className={styles.summaryName}>{row.name}</span>
                <span className={styles.summaryValue}>{row.value ? row.value : <span className={styles.off}>Not set up</span>}</span>
              </span>
              <button
                type="button"
                className={styles.linkButton}
                onClick={() => open(row.section)}
                aria-label={`${row.value ? 'Edit' : 'Set up'} ${row.name}`}
              >
                {row.value ? 'Edit' : 'Set up'}
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.note}>The Newsroom preview never runs any of this. Changes reach readers a few seconds after you save.</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Google, Meta, TikTok, other platforms

function GoogleSection({ uid, values, errors }: Props) {
  return (
    <div className={styles.card}>
      {trackers('google').map((tracker) => (
        <TrackerField key={tracker.key} tracker={tracker} uid={uid} values={values} errors={errors} />
      ))}
      <p className={styles.note}>
        You can paste the whole install code: the ID is taken from it. Google Analytics counts page views itself when readers move between pages
        (enhanced measurement, on by default).
      </p>
      <p className={styles.warning}>
        If Google Analytics already runs inside your Tag Manager container, leave the measurement ID empty here, or every page view is counted twice.
      </p>
    </div>
  );
}

function MetaSection({ uid, values, errors, open }: Props) {
  return (
    <div className={styles.card}>
      <TextField
        id={`${uid}-pixel`}
        name="meta_pixel_id"
        label="Meta Pixel ID"
        optional
        defaultValue={values.metaPixelId}
        error={errors.metaPixelId}
        placeholder="123456789012345"
        hint="Meta Events Manager: Data sources, your pixel, Settings. Sends PageView on every page a reader opens, Facebook and Instagram alike."
        mono
        inputMode="numeric"
        autoComplete="off"
      />
      <p className={styles.note}>
        Reader actions such as opening an article are sent as{' '}
        <button type="button" className={styles.linkButton} onClick={() => open('events')}>
          conversion events
        </button>
        . To verify the domain with Meta, use{' '}
        <button type="button" className={styles.linkButton} onClick={() => open('verification')}>
          Domain verification
        </button>
        .
      </p>
    </div>
  );
}

function TikTokSection({ uid, values, errors, open }: Props) {
  return (
    <div className={styles.card}>
      {trackers('tiktok').map((tracker) => (
        <TrackerField key={tracker.key} tracker={tracker} uid={uid} values={values} errors={errors} />
      ))}
      <p className={styles.note}>
        Sends a page view on every page a reader opens. Reader actions go to TikTok as{' '}
        <button type="button" className={styles.linkButton} onClick={() => open('events')}>
          conversion events
        </button>
        .
      </p>
    </div>
  );
}

function OtherSection({ uid, values, errors }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.fields}>
        {trackers('other').map((tracker) => (
          <TrackerField key={tracker.key} tracker={tracker} uid={uid} values={values} errors={errors} />
        ))}
      </div>
      <p className={styles.note}>Each platform loads only when its ID is filled in, and only after the reader accepts cookies.</p>
    </div>
  );
}

// ---------------------------------------------------------------- Custom code

function CodeSection({ uid, values, errors }: Props) {
  return (
    <div className={styles.card}>
      <p className={styles.note}>
        For Google Ad Manager setup code, Adsterra, Media.net, PropellerAds, other analytics and anything without its own field. Paste it exactly as
        the network gives it.
      </p>
      <TextArea
        id={`${uid}-head`}
        name="head_code"
        label="Code for the <head>"
        optional
        defaultValue={values.headCode}
        error={errors.headCode}
        rows={7}
        className={styles.code}
        mono
        spellCheck={false}
      />
      <TextArea
        id={`${uid}-body`}
        name="body_code"
        label="Code for the end of the <body>"
        optional
        defaultValue={values.bodyCode}
        error={errors.bodyCode}
        rows={7}
        className={styles.code}
        mono
        spellCheck={false}
        hint="For social bars, pop-unders and similar codes that networks ask you to place before </body>."
      />
    </div>
  );
}

// ---------------------------------------------------------------- Conversion events

function EventsSection({ uid, values, errors, open }: Props) {
  const anyPixel = Boolean(values.metaPixelId) || TRACKERS.some((tracker) => values.tracking[tracker.key]);
  return (
    <div className={styles.card}>
      {!anyPixel && (
        <p className={styles.warning}>
          No pixel is set up yet. Add one under{' '}
          <button type="button" className={styles.linkButton} onClick={() => open('google')}>
            Google
          </button>
          ,{' '}
          <button type="button" className={styles.linkButton} onClick={() => open('meta')}>
            Meta
          </button>
          ,{' '}
          <button type="button" className={styles.linkButton} onClick={() => open('tiktok')}>
            TikTok
          </button>{' '}
          or{' '}
          <button type="button" className={styles.linkButton} onClick={() => open('other')}>
            Other platforms
          </button>{' '}
          for these events to go anywhere.
        </p>
      )}
      <ul className={styles.events}>
        {EVENT_TRIGGERS.map((trigger) => {
          const setting = values.events[trigger.key] ?? NO_EVENT;
          const list = sentAs(trigger.key, values.tracking, values.metaPixelId);
          const idErrors = ['googleAdsLabel', 'linkedinId', 'xEventId'].some((field) => errors[`event.${trigger.key}.${field}`]);
          const hasIds = Boolean(setting.googleAdsLabel || setting.linkedinId || setting.xEventId);
          return (
            <li key={trigger.key} className={styles.event}>
              <CheckboxField
                id={`${uid}-event-${trigger.key}`}
                name={`event_${trigger.key}`}
                label={trigger.name}
                hint={trigger.when}
                defaultChecked={setting.on}
              />
              {list.length > 0 && (
                <p className={styles.sentAs}>
                  <span>Sent as</span>
                  {list.map((item) => (
                    <span key={item.platform} className={styles.chip}>
                      {item.platform} <code>{item.name}</code>
                    </span>
                  ))}
                </p>
              )}
              <details className={styles.more} open={hasIds || idErrors}>
                <summary>Conversion IDs for Google Ads, LinkedIn and X</summary>
                <div className={styles.fields}>
                  <TextField
                    id={`${uid}-event-${trigger.key}-ads`}
                    name={`event_${trigger.key}_ads`}
                    label={`${trigger.name}: Google Ads conversion label`}
                    optional
                    defaultValue={setting.googleAdsLabel}
                    error={errors[`event.${trigger.key}.googleAdsLabel`]}
                    placeholder="AbC-dEf_123"
                    hint="Google Ads: Goals, Conversions, your conversion, Tag setup. The part after the slash in send_to."
                    mono
                    autoComplete="off"
                  />
                  <TextField
                    id={`${uid}-event-${trigger.key}-linkedin`}
                    name={`event_${trigger.key}_linkedin`}
                    label={`${trigger.name}: LinkedIn conversion ID`}
                    optional
                    defaultValue={setting.linkedinId}
                    error={errors[`event.${trigger.key}.linkedinId`]}
                    placeholder="12345678"
                    hint="Campaign Manager: Analyze, Conversion tracking, your conversion (event-specific)."
                    mono
                    inputMode="numeric"
                    autoComplete="off"
                  />
                  <TextField
                    id={`${uid}-event-${trigger.key}-x`}
                    name={`event_${trigger.key}_x`}
                    label={`${trigger.name}: X event ID`}
                    optional
                    defaultValue={setting.xEventId}
                    error={errors[`event.${trigger.key}.xEventId`]}
                    placeholder="tw-o1abc-o2def"
                    hint="X Ads: Events manager, your event."
                    mono
                    autoComplete="off"
                  />
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <p className={styles.note}>
        Events carry only what the page knows (the article address and section, the search words, the banner name), never anything about the reader.
        They are sent after the reader accepts cookies.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Domain verification

function VerificationSection({ uid, values, errors }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.fields}>
        {VERIFICATIONS.map((item) => (
          <TextField
            key={item.key}
            id={`${uid}-verify-${item.key}`}
            name={`verify_${item.key}`}
            label={`${item.name} code`}
            optional
            defaultValue={values.verification[item.key] ?? ''}
            error={errors[`verify.${item.key}`]}
            placeholder={`<meta name="${item.meta}" content="…">`}
            hint={item.where}
            mono
            spellCheck={false}
            autoComplete="off"
          />
        ))}
      </div>
      <p className={styles.note}>Paste the code, or the whole tag the platform gives you: the code is taken from it.</p>
      <TextArea
        id={`${uid}-verify`}
        name="verification_meta"
        label="Other verification tags"
        optional
        defaultValue={values.verificationMeta}
        error={errors.verificationMeta}
        rows={3}
        mono
        spellCheck={false}
        placeholder={'<meta name="network-site-verification" content="abc123">'}
        hint="For ad networks and other services: one <meta> tag per line."
      />
    </div>
  );
}

// ---------------------------------------------------------------- Cookie consent

function ConsentSection({ uid, values, errors }: Props) {
  return (
    <div className={styles.card}>
      <p className={styles.note}>
        Readers in the EU, the UK and Switzerland must agree before ad and tracking cookies are used, and Indonesia&apos;s data protection law (UU
        PDP) asks for consent too. With the banner on, nothing from Google, Meta, TikTok or any other platform loads until the reader chooses Accept
        all.
      </p>
      <CheckboxField
        id={`${uid}-consent`}
        name="consent_required"
        label="Ask readers before loading ads and tracking code"
        defaultChecked={values.consentRequired}
        hint="Recommended. Turning it off loads everything straight away for every reader; that is your legal decision."
      />
      <TextField
        id={`${uid}-privacy`}
        name="privacy_url"
        label="Privacy policy link"
        defaultValue={values.privacyUrl}
        error={errors.privacyUrl}
        placeholder="/privacy-policy"
        hint={
          <>
            Shown in the banner. Publish the page under <Link href="/newsroom/pages">Pages</Link> first, and name the platforms you use in it.
          </>
        }
        mono
      />
      <p className={styles.note}>
        Sponsor banners are plain images and links: they show without asking, and their views and clicks are counted without cookies.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Google AdSense

function AdsenseSection({ uid, values, errors, data }: Props) {
  return (
    <>
      <div className={styles.card}>
        <TextField
          id={`${uid}-client`}
          name="adsense_client"
          label="Publisher ID"
          optional
          defaultValue={values.adsenseClient}
          error={errors.adsenseClient}
          placeholder="ca-pub-1234567890123456"
          hint="AdSense: Account, Settings, Account information. Adds the AdSense verification tag and the ads.txt line, even while ads are off."
          mono
          autoComplete="off"
        />
        <CheckboxField
          id={`${uid}-auto`}
          name="adsense_auto"
          label="Load AdSense on every page for Auto ads"
          defaultChecked={values.adsenseAuto}
          hint="Auto ads choose their own places, including anchor and vignette ads. Turn them on or off for the site in AdSense: Ads, By site. Leave this off to show ads only in your slots."
        />
        {errors.adsenseAuto && <p className={styles.warning}>{errors.adsenseAuto}</p>}
        <TextField
          id={`${uid}-label`}
          name="label"
          label="Label above ads"
          defaultValue={values.label}
          error={errors.label}
          maxLength={40}
          hint="AdSense asks for “Advertisement” or “Sponsored links”."
        />
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>Ad slots</h3>
        <p className={styles.note}>
          Fixed places on the site, each with a reserved height so pages do not jump when an ad loads. Create a unit in AdSense (Ads, By ad unit) and
          copy its data-ad-slot number into a slot. A live sponsor banner takes the place of the slot in the same place.
        </p>
        <div className={ui.tableWrap}>
          <table className={ui.table}>
            <thead>
              <tr>
                <th scope="col">Slot</th>
                <th scope="col">Code</th>
                <th scope="col">Phones</th>
                <th scope="col">Wide screens</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.slots.map((slot) => (
                <tr key={slot.placement}>
                  <td className={ui.cellTitle}>
                    <Link href={`/newsroom/ads/${slot.placement}`}>{slot.name}</Link>
                    <span className={ui.slug}>{slot.where}</span>
                  </td>
                  <td>{slot.code}</td>
                  <td>{slot.phones}</td>
                  <td>{slot.wide}</td>
                  <td>{slot.enabled ? 'On' : 'Off'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={styles.card}>
        <h3 className={styles.cardTitle}>ads.txt</h3>
        <p className={styles.note}>
          Published at{' '}
          <a href="/ads.txt" target="_blank" rel="noopener">
            /ads.txt
          </a>
          . The AdSense line is added for you from the publisher ID:
        </p>
        <pre className={styles.preview}>{adsenseAdsTxtLine(values.adsenseClient) || 'No AdSense line yet: add the publisher ID above.'}</pre>
        <TextArea
          id={`${uid}-adstxt`}
          name="ads_txt"
          label="Other lines"
          optional
          defaultValue={values.adsTxt}
          error={errors.adsTxt}
          rows={5}
          mono
          spellCheck={false}
          placeholder="adsterra.com, 1234567, DIRECT"
          hint="One line per network, exactly as the network gives it. Comments start with #."
        />
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Sponsor banners

function BannersSection({ data }: Props) {
  return (
    <div className={styles.card}>
      <div className={styles.listHead}>
        <p className={styles.note}>
          Upload the image to the media library (or straight from the banner form), add the sponsor&apos;s link and the dates. While a banner is live
          it replaces the ad slot in its place; with two live banners in one place, the one that started last shows.
        </p>
        {!data.migrationMissing && (
          <ButtonLink href="/newsroom/ads/banners/new" icon="plus" variant="primary">
            Add banner
          </ButtonLink>
        )}
      </div>
      {data.migrationMissing ? (
        <p className={styles.warning}>Sponsor banners need the v0.6.2 database update first.</p>
      ) : data.banners.length === 0 ? (
        <p className={styles.note}>No sponsor banners yet.</p>
      ) : (
        <div className={ui.tableWrap}>
          <table className={ui.table}>
            <thead>
              <tr>
                <th scope="col">Banner</th>
                <th scope="col">Runs</th>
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
              {data.banners.map((banner) => (
                <tr key={banner.id}>
                  <td className={ui.cellTitle}>
                    <span className={styles.bannerCell}>
                      {banner.thumb ? (
                        <CloudImage image={banner.thumb} alt="" sizes="72px" className={styles.thumb} />
                      ) : (
                        <span className={styles.thumb} aria-hidden="true" />
                      )}
                      <span>
                        <Link href={`/newsroom/ads/banners/${banner.id}`}>{banner.name}</Link>
                        <span className={ui.slug}>{banner.placementName}</span>
                      </span>
                    </span>
                  </td>
                  <td>{banner.dates}</td>
                  <td>
                    <span className={styles.status} data-status={banner.status}>
                      {banner.statusLabel}
                    </span>
                  </td>
                  <td className={styles.num}>{banner.views.toLocaleString('en-GB')}</td>
                  <td className={styles.num}>{banner.clicks.toLocaleString('en-GB')}</td>
                  <td className={styles.num}>{banner.ctr}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.banners.length > 0 && <p className={styles.note}>Views and clicks of the last 30 days. The full numbers are in the report.</p>}
    </div>
  );
}
