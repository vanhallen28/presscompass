'use client';

import { useEffect, useRef } from 'react';
import type { EventParams } from '@/modules/ads/events';
import type { EventTrigger } from '@/modules/ads/tracking';
import { track } from './track';

// Conversion events tied to a page: rendered only while ads are on and the event is switched on.

/** Sends the event once each time the page is shown (opening an article, a search). */
export function TrackOnShow({ trigger, params }: { trigger: EventTrigger; params: EventParams }) {
  const key = JSON.stringify([trigger, params]);
  useEffect(() => {
    const [name, values] = JSON.parse(key) as [EventTrigger, EventParams];
    track(name, values);
  }, [key]);
  return null;
}

/** Sends the event once when this point of the page comes into view (the end of the article). */
export function TrackWhenSeen({ trigger, params }: { trigger: EventTrigger; params: EventParams }) {
  const marker = useRef<HTMLSpanElement>(null);
  const key = JSON.stringify([trigger, params]);
  useEffect(() => {
    const element = marker.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      const [name, values] = JSON.parse(key) as [EventTrigger, EventParams];
      track(name, values);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [key]);
  return <span ref={marker} aria-hidden="true" data-track-end="" style={{ display: 'block', height: 1 }} />;
}
