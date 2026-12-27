'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import type { Placement } from '@/modules/ads/types';
import { track } from './track';

// The link around a sponsor banner. Counts one view when at least half of the banner has been on screen, and one
// click, by posting to /api/sponsor (no cookies, nothing about the reader). A click is also a conversion event.

function count(id: string, kind: 'view' | 'click') {
  const body = JSON.stringify({ id, kind });
  try {
    if (navigator.sendBeacon?.('/api/sponsor', body)) return;
  } catch {
    // Some browsers refuse beacons in private windows; fall back to fetch.
  }
  void fetch('/api/sponsor', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
}

export function SponsorLink({
  id,
  name,
  placement,
  href,
  className,
  children,
}: {
  id: string;
  name: string;
  placement: Placement;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const link = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const element = link.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) return;
        observer.disconnect();
        count(id, 'view');
      },
      { threshold: [0.5] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [id]);

  const external = /^https?:\/\//i.test(href);
  return (
    <a
      ref={link}
      href={href}
      className={className}
      rel={external ? 'sponsored noopener' : 'sponsored'}
      target={external ? '_blank' : undefined}
      onClick={() => {
        count(id, 'click');
        track('sponsor_click', { bannerId: id, bannerName: name, placement });
      }}
    >
      {children}
    </a>
  );
}
