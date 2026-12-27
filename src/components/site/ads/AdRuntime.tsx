'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { eventCalls } from '@/modules/ads/events';
import type { SiteEvents, Tracking } from '@/modules/ads/tracking';
import { injectCode, loadScript, whenConsented } from './loader';
import { installPixels, navigated, runCalls } from './pixels';
import { takeQueued, TRACK_EVENT } from './track';

// Site-wide ad and tracking code, mounted once in the site layout. Nothing loads before the reader accepts
// (or straight away when consent is off). Pixels count a page view for every page the reader opens, also when
// Next.js changes pages without a full load, and receive the reader actions chosen as conversion events.

export type RuntimeConfig = {
  consentRequired: boolean;
  adsenseClient: string;
  /** Load adsbygoogle.js: Auto ads are on, or a slot uses AdSense. */
  adsense: boolean;
  /** Load gpt.js: a slot uses Ad Manager. */
  gpt: boolean;
  metaPixelId: string;
  headCode: string;
  bodyCode: string;
  tracking: Tracking;
  events: SiteEvents;
};

let started = false;
let lastPath: string | null = null;

function installMetaPixel(id: string) {
  if (window.fbq) return;
  const fbq = ((...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  }) as NonNullable<Window['fbq']>;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;
  loadScript('https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', id);
  fbq('track', 'PageView');
}

function sendQueued(config: RuntimeConfig) {
  for (const [trigger, params] of takeQueued()) runCalls(eventCalls(trigger, params, config));
}

function start(config: RuntimeConfig) {
  if (started) return;
  started = true;
  lastPath = window.location.pathname;
  if (config.adsense && config.adsenseClient) {
    loadScript(`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.adsenseClient}`, { crossorigin: 'anonymous' });
  }
  if (config.gpt) {
    window.googletag = window.googletag || { cmd: [] };
    loadScript('https://securepubads.g.doubleclick.net/tag/js/gpt.js', { crossorigin: 'anonymous' });
  }
  if (config.metaPixelId) installMetaPixel(config.metaPixelId);
  installPixels(config.tracking);
  if (config.headCode) injectCode(document.head, config.headCode);
  if (config.bodyCode) injectCode(document.body, config.bodyCode);
  // Actions that happened before the reader chose (opening this article, for example), then the ones to come.
  sendQueued(config);
  window.addEventListener(TRACK_EVENT, () => sendQueued(config));
}

export function AdRuntime({ config }: { config: RuntimeConfig }) {
  const pathname = usePathname();

  useEffect(() => whenConsented(config.consentRequired, () => start(config)), [config]);

  useEffect(() => {
    return whenConsented(config.consentRequired, () => {
      if (!started || lastPath === pathname) return;
      lastPath = pathname;
      window.fbq?.('track', 'PageView');
      navigated(config.tracking, pathname);
    });
  }, [config, pathname]);

  return null;
}
