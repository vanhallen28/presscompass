'use server';

import { redirect } from 'next/navigation';
import { createSessionClient } from '@/lib/supabase/clients';
import { requireStaff } from '@/modules/auth/staff';
import { refreshSite } from '@/modules/site/invalidate';
import { parseBanner } from './banners';
import { PLACEMENT_KEYS, type Placement } from './types';
import { type Errors, parseAdSettings, parseAdSlot } from './validate';

// Server Actions for the Ads pages. Each one checks the session itself.

export type AdsFormState = { errors: Errors; values?: Record<string, unknown>; message?: string; savedAt?: string; enabled?: boolean };

const MIGRATION_HINT = 'The database is missing the v0.6.2 update. Apply supabase/migrations/20261227000100_ads_tracking.sql, then try again.';

const isMissingColumn = (error: { code?: string; message: string }) =>
  ['PGRST204', '42703', 'PGRST205', '42P01'].includes(error.code ?? '') || /column|does not exist|could not find/i.test(error.message);

/**
 * Saves the whole Ads & tracking panel. Returns the saved values (the form shows them again, normalised) and the time,
 * so the panel stays on the section the owner was in.
 */
export async function saveAdSettings(_prev: AdsFormState, form: FormData): Promise<AdsFormState> {
  await requireStaff();
  const { values, errors } = parseAdSettings(form);
  if (Object.keys(errors).length) return { errors, values, message: 'Not saved. Check the fields marked in red.' };
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from('ad_settings')
    .update({
      enabled: values.enabled,
      consent_required: values.consentRequired,
      privacy_url: values.privacyUrl,
      label: values.label,
      adsense_client: values.adsenseClient,
      adsense_auto: values.adsenseAuto,
      meta_pixel_id: values.metaPixelId,
      head_code: values.headCode,
      body_code: values.bodyCode,
      verification_meta: values.verificationMeta,
      ads_txt: values.adsTxt,
      tracking: values.tracking,
      verification: values.verification,
      events: values.events,
    })
    .eq('id', true)
    .select('updated_at')
    .maybeSingle<{ updated_at: string }>();
  if (error) {
    const message = isMissingColumn(error) ? MIGRATION_HINT : `Not saved. ${error.message}`;
    return { errors: {}, values, message };
  }
  refreshSite();
  return { errors: {}, values, savedAt: data?.updated_at ?? new Date().toISOString(), enabled: values.enabled };
}

export async function saveAdSlot(_prev: AdsFormState, form: FormData): Promise<AdsFormState> {
  await requireStaff();
  const placement = form.get('placement');
  if (typeof placement !== 'string' || !PLACEMENT_KEYS.includes(placement as Placement)) redirect('/newsroom/ads');
  const { values, errors } = parseAdSlot(form, placement as Placement);
  const supabase = await createSessionClient();
  if (values.enabled && values.kind === 'adsense' && !errors.adsenseSlot) {
    const { data } = await supabase.from('ad_settings').select('adsense_client').maybeSingle<{ adsense_client: string }>();
    if (!data?.adsense_client) errors.kind = 'Add the AdSense publisher ID under Ads & tracking, Google AdSense first.';
  }
  if (Object.keys(errors).length) return { errors, values, message: 'Check the fields marked below.' };
  const { error } = await supabase
    .from('ad_slots')
    .update({
      enabled: values.enabled,
      kind: values.kind,
      adsense_slot: values.adsenseSlot,
      adsense_format: values.adsenseFormat,
      adsense_layout_key: values.adsenseLayoutKey,
      gpt_path: values.gptPath,
      gpt_sizes: values.gptSizes,
      html: values.html,
      height_mobile: values.heightMobile,
      height_desktop: values.heightDesktop,
      paragraph: values.paragraph,
    })
    .eq('placement', values.placement);
  if (error) return { errors: {}, values, message: `The slot could not be saved. ${error.message}` };
  refreshSite();
  redirect('/newsroom/ads?notice=slot-updated#adsense');
}

export type BannerFormState = { errors: Errors; values?: Record<string, unknown>; message?: string };

/** Adds a banner (no `id`) or changes one. */
export async function saveBanner(_prev: BannerFormState, form: FormData): Promise<BannerFormState> {
  await requireStaff();
  const id = form.get('id');
  const { values, errors, startsAt, endsAt } = parseBanner(form);
  if (Object.keys(errors).length) return { errors, values, message: 'Not saved. Check the fields marked in red.' };
  const row = {
    name: values.name,
    placement: values.placement,
    media_id: values.mediaId,
    mobile_media_id: values.mobileMediaId || null,
    link_url: values.linkUrl,
    starts_at: startsAt?.toISOString() ?? null,
    ends_at: endsAt?.toISOString() ?? null,
    enabled: values.enabled,
  };
  const supabase = await createSessionClient();
  const editing = typeof id === 'string' && id !== '';
  const { error } = editing ? await supabase.from('sponsor_banners').update(row).eq('id', id) : await supabase.from('sponsor_banners').insert(row);
  if (error) {
    const message = isMissingColumn(error) ? MIGRATION_HINT : `Not saved. ${error.message}`;
    return { errors: {}, values, message };
  }
  refreshSite();
  redirect(`/newsroom/ads?notice=${editing ? 'banner-updated' : 'banner-created'}#banners`);
}

export async function deleteBanner(form: FormData): Promise<void> {
  await requireStaff();
  const id = form.get('id');
  if (typeof id !== 'string' || !id) redirect('/newsroom/ads#banners');
  const supabase = await createSessionClient();
  const { error } = await supabase.from('sponsor_banners').delete().eq('id', id);
  if (error) throw new Error(`The banner could not be deleted. ${error.message}`);
  refreshSite();
  redirect('/newsroom/ads?notice=banner-deleted#banners');
}
