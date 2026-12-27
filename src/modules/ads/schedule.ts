import 'server-only';
import { createAdminClient } from '@/lib/supabase/clients';
import { TAGS } from '@/modules/site/cache';
import { expireTags } from '@/modules/site/invalidate';
import { bannerStatus } from './banners';

// Sponsor banners start and end at set times, but site pages are cached. The cron job (every 5 minutes) compares the
// banners that are live now with the last run (app_meta `sponsor_live`) and refreshes the site when they changed.
// Never throws.

export type ScheduleResult = 'unchanged' | 'refreshed' | 'skipped';

type Row = { id: string; enabled: boolean; starts_at: string | null; ends_at: string | null };

/** The ids of the banners live at `now`, sorted and joined: the value compared between runs. */
export function liveKey(rows: Row[], now: Date): string {
  return rows
    .filter((row) => bannerStatus({ enabled: row.enabled, startsAt: row.starts_at, endsAt: row.ends_at }, now) === 'live')
    .map((row) => row.id)
    .sort()
    .join(',');
}

export async function refreshSponsorSchedule(now = new Date()): Promise<ScheduleResult> {
  try {
    const supabase = createAdminClient();
    const [{ data, error }, { data: meta }] = await Promise.all([
      supabase.from('sponsor_banners').select('id,enabled,starts_at,ends_at').returns<Row[]>(),
      supabase.from('app_meta').select('value').eq('key', 'sponsor_live').maybeSingle<{ value: { live?: string } }>(),
    ]);
    if (error) return 'skipped';
    const live = liveKey(data ?? [], now);
    if (meta?.value?.live === live) return 'unchanged';
    await supabase.from('app_meta').upsert({ key: 'sponsor_live', value: { live, checkedAt: now.toISOString() } });
    expireTags([TAGS.site]);
    return 'refreshed';
  } catch {
    return 'skipped';
  }
}
