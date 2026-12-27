'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ds/Button';
import { track } from './ads/track';
import styles from './site.module.css';

// Share (the device's share sheet, where there is one) and Copy link, next to the byline. Both count as the
// "Shares an article" conversion event while ads are on (AdRuntime ignores it otherwise).

const noop = () => () => {};

export function ShareButtons({ title, item, section }: { title: string; item?: string; section?: string }) {
  const canShare = useSyncExternalStore(noop, () => typeof navigator.share === 'function', () => false);
  const [copied, setCopied] = useState(false);

  async function copy() {
    track('share', { method: 'copy_link', item, section, title });
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className={styles.actions}>
      <span className={styles.copied} role="status">
        {copied ? 'Link copied' : ''}
      </span>
      {canShare && (
        <Button variant="quiet" icon="external" aria-label="Share" onClick={() => {
            track('share', { method: 'share', item, section, title });
            void navigator.share({ title, url: window.location.href }).catch(() => {});
          }} />
      )}
      <Button variant="quiet" icon="link" aria-label="Copy link" onClick={() => void copy()} />
    </div>
  );
}
