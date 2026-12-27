'use client';

import { type PixelCall, type PixelFn } from '@/modules/ads/events';
import type { Tracking } from '@/modules/ads/tracking';
import { loadScript } from './loader';

// Pixels and tags in the browser, installed once after consent (AdRuntime). Each installer runs the platform's own
// base code with the ID filled in (IDs are checked against strict patterns before they are saved), including the
// page view the base code sends for the first page. `navigated` counts later pages that Next.js opens without a full load.

type Fn = ((...args: unknown[]) => unknown) & Record<string, unknown>;
type PixelWindow = Record<string, unknown>;

const win = () => window as unknown as PixelWindow;

/** Runs a platform's base code. The code is ours (a fixed snippet and a checked ID), never pasted by anyone. */
function inline(code: string) {
  const script = document.createElement('script');
  script.text = code;
  document.head.appendChild(script);
}

const q = (value: string) => JSON.stringify(value);

function installGtag(t: Tracking) {
  const first = t.ga4 || t.googleAds;
  if (!first) return;
  const w = win();
  w.dataLayer = (w.dataLayer as unknown[]) || [];
  // gtag must push the Arguments object itself (the early consent script defines it the same way).
  w.gtag =
    w.gtag ||
    function gtag() {
      // eslint-disable-next-line prefer-rest-params
      (w.dataLayer as unknown[]).push(arguments);
    };
  loadScript(`https://www.googletagmanager.com/gtag/js?id=${first}`);
  const gtag = w.gtag as Fn;
  gtag('js', new Date());
  if (t.ga4) gtag('config', t.ga4);
  if (t.googleAds) gtag('config', t.googleAds);
}

function installGtm(id: string) {
  const w = win();
  w.dataLayer = (w.dataLayer as unknown[]) || [];
  (w.dataLayer as unknown[]).push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  loadScript(`https://www.googletagmanager.com/gtm.js?id=${id}`);
}

const INSTALL: Partial<Record<keyof Tracking, (id: string) => void>> = {
  tiktok: (id) =>
    inline(
      `!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=d.createElement("script");o.type="text/javascript",o.async=!0,o.src=r+"?sdkid="+e+"&lib="+t;var a=d.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load(${q(id)});ttq.page();}(window,document,"ttq");`,
    ),
  linkedin: (id) =>
    inline(
      `window._linkedin_partner_id=${q(id)};window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];window._linkedin_data_partner_ids.push(window._linkedin_partner_id);(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}var s=document.getElementsByTagName("script")[0];var b=document.createElement("script");b.type="text/javascript";b.async=true;b.src="https://snap.licdn.com/li.lms-analytics/insight.min.js";s.parentNode.insertBefore(b,s);})(window.lintrk);`,
    ),
  x: (id) =>
    inline(
      `!function(e,t,n,s,u,a){e.twq||(s=e.twq=function(){s.exe?s.exe.apply(s,arguments):s.queue.push(arguments);},s.version="1.1",s.queue=[],u=t.createElement(n),u.async=!0,u.src="https://static.ads-twitter.com/uwt.js",a=t.getElementsByTagName(n)[0],a.parentNode.insertBefore(u,a))}(window,document,"script");twq("config",${q(id)});`,
    ),
  pinterest: (id) =>
    inline(
      `!function(e){if(!window.pintrk){window.pintrk=function(){window.pintrk.queue.push(Array.prototype.slice.call(arguments))};var n=window.pintrk;n.queue=[],n.version="3.0";var t=document.createElement("script");t.async=!0,t.src=e;var r=document.getElementsByTagName("script")[0];r.parentNode.insertBefore(t,r)}}("https://s.pinimg.com/ct/core.js");pintrk("load",${q(id)});pintrk("page");`,
    ),
  snapchat: (id) =>
    inline(
      `(function(e,t,n){if(e.snaptr)return;var a=e.snaptr=function(){a.handleRequest?a.handleRequest.apply(a,arguments):a.queue.push(arguments)};a.queue=[];var s="script";var r=t.createElement(s);r.async=!0;r.src=n;var u=t.getElementsByTagName(s)[0];u.parentNode.insertBefore(r,u);})(window,document,"https://sc-static.net/scevent.min.js");snaptr("init",${q(id)},{});snaptr("track","PAGE_VIEW");`,
    ),
  clarity: (id) =>
    inline(
      `(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script",${q(id)});window.clarity("consentv2",{ad_Storage:"granted",analytics_Storage:"granted"});`,
    ),
  uet: (id) =>
    inline(
      `(function(w,d,t,r,u){var f,n,i;w[u]=w[u]||[],f=function(){var o={ti:${q(id)},enableAutoSpaTracking:true};o.q=w[u],w[u]=new UET(o),w[u].push("pageLoad")},n=d.createElement(t),n.src=r,n.async=1,n.onload=n.onreadystatechange=function(){var s=this.readyState;s&&s!=="loaded"&&s!=="complete"||(f(),n.onload=n.onreadystatechange=null)},i=d.getElementsByTagName(t)[0],i.parentNode.insertBefore(n,i)})(window,document,"script","https://bat.bing.com/bat.js","uetq");`,
    ),
  reddit: (id) =>
    inline(
      `!function(w,d){if(!w.rdt){var p=w.rdt=function(){p.sendEvent?p.sendEvent.apply(p,arguments):p.callQueue.push(arguments)};p.callQueue=[];var t=d.createElement("script");t.src="https://www.redditstatic.com/ads/pixel.js",t.async=!0;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(t,s)}}(window,document);rdt("init",${q(id)});rdt("track","PageVisit");`,
    ),
};

/** Installs every pixel that has an ID. Safe to call once per page load. */
export function installPixels(tracking: Tracking) {
  installGtag(tracking);
  if (tracking.gtm) installGtm(tracking.gtm);
  for (const [key, install] of Object.entries(INSTALL) as [keyof Tracking, (id: string) => void][]) {
    const id = tracking[key];
    if (id) install(id);
  }
}

/**
 * A page that Next.js opened without a full load. Google Analytics (enhanced measurement), Microsoft UET (automatic
 * SPA tracking) and Clarity notice these themselves; the others are told here.
 */
export function navigated(tracking: Tracking, path: string) {
  const w = win();
  const call = (name: string, ...args: unknown[]) => (typeof w[name] === 'function' ? (w[name] as Fn)(...args) : undefined);
  if (tracking.googleAds) call('gtag', 'event', 'page_view', { send_to: tracking.googleAds, page_path: path });
  if (tracking.gtm) (w.dataLayer as unknown[] | undefined)?.push({ event: 'pc_page_view', page_path: path, page_title: document.title });
  if (tracking.tiktok) (w.ttq as { page?: () => void } | undefined)?.page?.();
  if (tracking.linkedin) call('lintrk', 'track');
  if (tracking.pinterest) call('pintrk', 'page');
  if (tracking.snapchat) call('snaptr', 'track', 'PAGE_VIEW');
  if (tracking.reddit) call('rdt', 'track', 'PageVisit');
}

/** Runs the calls for a conversion event on the platforms that are installed. */
export function runCalls(calls: PixelCall[]) {
  const w = win();
  const fns: Record<PixelFn, (args: unknown[]) => void> = {
    gtag: (args) => (w.gtag as Fn | undefined)?.(...args),
    dataLayer: (args) => (w.dataLayer as unknown[] | undefined)?.push(args[0]),
    fbq: (args) => (w.fbq as Fn | undefined)?.(...args),
    ttq: (args) => ((w.ttq as Record<string, Fn> | undefined)?.[args[0] as string] as Fn | undefined)?.(...args.slice(1)),
    lintrk: (args) => (w.lintrk as Fn | undefined)?.(...args),
    twq: (args) => (w.twq as Fn | undefined)?.(...args),
    pintrk: (args) => (w.pintrk as Fn | undefined)?.(...args),
    snaptr: (args) => (w.snaptr as Fn | undefined)?.(...args),
    uetq: (args) => (w.uetq as { push: (...a: unknown[]) => void } | undefined)?.push(...args),
    rdt: (args) => (w.rdt as Fn | undefined)?.(...args),
    clarity: (args) => (w.clarity as Fn | undefined)?.(...args),
  };
  for (const call of calls) {
    try {
      fns[call.fn](call.args);
    } catch {
      // A platform's script failing must never break the page.
    }
  }
}
