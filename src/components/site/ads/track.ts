'use client';

import type { EventParams } from '@/modules/ads/events';
import type { EventTrigger } from '@/modules/ads/tracking';

// Reader actions for conversion events. Components call track(); AdRuntime sends the queued actions to the pixels
// once the reader has accepted cookies (and drops them when the event is off). Without ads nothing reads the queue.

export const TRACK_EVENT = 'pc-track';

declare global {
  interface Window {
    __pcTrack?: [EventTrigger, EventParams][];
  }
}

export function track(trigger: EventTrigger, params: EventParams = {}) {
  (window.__pcTrack = window.__pcTrack || []).push([trigger, params]);
  window.dispatchEvent(new Event(TRACK_EVENT));
}

/** Takes the queued actions out of the queue. */
export function takeQueued(): [EventTrigger, EventParams][] {
  const queued = window.__pcTrack ?? [];
  window.__pcTrack = [];
  return queued;
}
