'use client';

import { type KeyboardEvent, useActionState, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '@/components/ds/Icon';
import { formatWib } from '@/lib/time';
import { type AdsFormState, saveAdSettings } from '@/modules/ads/actions';
import type { AdSettings } from '@/modules/ads/types';
import { errorSection } from '@/modules/ads/validate';
import { SubmitButton } from '../SubmitButton';
import { Notice } from '../ui';
import { type BannerItem, type PanelData, SectionBody } from './AdsSections';
import styles from './panel.module.css';
import { AD_SECTIONS, type AdSectionKey, isAdSection } from './sections';

// The Ads & tracking panel. One form holds every section, so Save keeps changes made in several sections; the menu
// only shows one section at a time (the others stay in the form, hidden). The section is kept in the address (#google).

export type { BannerItem };

const subscribeHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

export function AdsPanel({
  initial,
  updatedAt,
  migrationMissing,
  slots,
  banners,
  initialSection,
  notice,
}: {
  initial: AdSettings;
  updatedAt: string;
  migrationMissing: boolean;
  slots: PanelData['slots'];
  banners: BannerItem[];
  initialSection: AdSectionKey;
  notice?: string;
}) {
  const [state, action] = useActionState<AdsFormState, FormData>(saveAdSettings, { errors: {} });
  const uid = useId();
  const values: AdSettings = { ...initial, ...(state.values as Partial<AdSettings> | undefined) };
  const errors = state.errors;

  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => '',
  );
  const [picked, setPicked] = useState<AdSectionKey | null>(null);
  const [dirty, setDirty] = useState(false);
  // Edited since the server last answered: the save bar then says so instead of repeating the answer.
  const [edited, setEdited] = useState(false);
  const [seen, setSeen] = useState(state);
  // A new answer from the server: clean after a save, or open the first section with a problem.
  if (state !== seen) {
    setSeen(state);
    setEdited(false);
    if (state.savedAt) setDirty(false);
    const first = AD_SECTIONS.find((section) => Object.keys(state.errors).some((key) => errorSection(key) === section.key));
    if (first) setPicked(first.key);
  }
  const active: AdSectionKey = picked ?? (isAdSection(hash) ? hash : initialSection);

  const errorCounts = new Map<string, number>();
  for (const key of Object.keys(errors)) errorCounts.set(errorSection(key), (errorCounts.get(errorSection(key)) ?? 0) + 1);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function changed() {
    setDirty(true);
    setEdited(true);
  }

  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  function open(key: AdSectionKey, focus = false) {
    setPicked(key);
    window.history.replaceState(window.history.state, '', `#${key}`);
    if (focus) tabs.current[AD_SECTIONS.findIndex((section) => section.key === key)]?.focus();
  }
  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = AD_SECTIONS.findIndex((section) => section.key === active);
    const last = AD_SECTIONS.length - 1;
    const next = { ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(AD_SECTIONS[(next + last + 1) % (last + 1)].key, true);
  }

  const savedAt = state.savedAt ?? updatedAt;
  const live = state.savedAt ? state.enabled : initial.enabled;
  const tone = state.message && !edited ? 'error' : dirty ? 'dirty' : 'saved';
  const saveText =
    tone === 'error'
      ? state.message
      : dirty
        ? 'You have changes that are not saved yet'
        : `Saved ${formatWib(savedAt, 'short')} · ${live ? 'live on the site' : 'ads and tracking are off on the site'}`;

  return (
    <form action={action} className={styles.form} noValidate onInput={changed} onChange={changed}>
      {migrationMissing && (
        <Notice tone="error">
          The database is missing the v0.6.2 update, so pixels, conversion events, verification codes and sponsor banners cannot be saved yet. Apply
          supabase/migrations/20261227000100_ads_tracking.sql in Supabase, then reload this page.
        </Notice>
      )}
      {notice && <Notice tone="success">{notice}</Notice>}
      <div className={styles.layout}>
        <div className={styles.menu} role="tablist" aria-label="Ads & tracking sections" aria-orientation="vertical" onKeyDown={onMenuKey}>
          {AD_SECTIONS.map((section, index) => {
            const count = errorCounts.get(section.key) ?? 0;
            return (
              <button
                key={section.key}
                ref={(element) => {
                  tabs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${section.key}`}
                aria-controls={`${uid}-panel-${section.key}`}
                aria-selected={active === section.key}
                tabIndex={active === section.key ? 0 : -1}
                className={styles.tab}
                title={section.label}
                onClick={() => open(section.key)}
              >
                <span className={styles.tile}>
                  <Icon name={section.icon} size={18} />
                </span>
                <span className={styles.tabLabel}>{section.label}</span>
                {count > 0 && (
                  <span className={styles.badge}>
                    {count}
                    <span className="sr-only"> {count === 1 ? 'problem' : 'problems'}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {AD_SECTIONS.map((section) => (
          <div
            key={section.key}
            role="tabpanel"
            id={`${uid}-panel-${section.key}`}
            aria-labelledby={`${uid}-tab-${section.key}`}
            hidden={active !== section.key}
            className={styles.panel}
          >
            <div className={styles.card}>
              <div className={styles.head}>
                <span className={styles.headTile}>
                  <Icon name={section.icon} size={26} />
                </span>
                <div>
                  <h2 className={styles.headTitle}>{section.label}</h2>
                  <p className={styles.headText}>{section.description}</p>
                </div>
              </div>
            </div>
            <SectionBody
              section={section.key}
              uid={uid}
              values={values}
              errors={errors}
              data={{ slots, banners, migrationMissing }}
              open={(key) => open(key)}
            />
          </div>
        ))}
      </div>

      <div className={styles.saveBar}>
        <p className={styles.saveText} data-tone={tone} role="status">
          {saveText}
        </p>
        <SubmitButton pendingLabel="Saving…" icon="check">
          Save
        </SubmitButton>
      </div>
    </form>
  );
}
