-- PressCompass v0.6.2: the full Ads & tracking panel.
--
-- ad_settings gains three JSON columns. Each is checked by an immutable function, so the database refuses what
-- the Newsroom refuses:
--   tracking      IDs for Google (Analytics 4, Tag Manager, Ads), TikTok and other platforms. The Meta Pixel keeps
--                 its own column from Plan 5.
--   verification  domain verification codes (Google Search Console, Bing, Meta, Pinterest, Yandex).
--   events        conversion events: which reader actions go to the pixels, with optional IDs per platform.
--
-- sponsor_banners: banners sold directly (an image from the media library, a link, a place on the site, dates).
-- While one is live it takes the place of the ad slot in the same place. sponsor_stats counts views and clicks
-- per banner per day (Jakarta time); only sponsor_count() writes it, through the secret key.
--
-- The file can run more than once: pasted in the Supabase SQL editor first, then applied again by npm run db:push.

-- ---------------------------------------------------------------- checks for the JSON columns

create or replace function public.ad_tracking_valid(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1
    from jsonb_each(p) as e(key, value)
    where e.key not in ('ga4', 'gtm', 'googleAds', 'tiktok', 'linkedin', 'x', 'pinterest', 'snapchat', 'clarity', 'uet', 'reddit')
       or jsonb_typeof(e.value) <> 'string'
       or (e.value #>> '{}') !~ case e.key
         when 'ga4' then '^(G-[A-Z0-9]{4,20})?$'
         when 'gtm' then '^(GTM-[A-Z0-9]{4,12})?$'
         when 'googleAds' then '^(AW-[0-9]{6,15})?$'
         when 'tiktok' then '^([A-Z0-9]{15,30})?$'
         when 'linkedin' then '^([0-9]{3,12})?$'
         when 'x' then '^([a-z0-9]{4,12})?$'
         when 'pinterest' then '^([0-9]{6,20})?$'
         when 'snapchat' then '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})?$'
         when 'clarity' then '^([a-z0-9]{6,16})?$'
         when 'uet' then '^([0-9]{5,12})?$'
         else '^([a-z0-9]{2}_[a-z0-9]{3,30})?$'
       end
  );
$$;

create or replace function public.ad_verification_valid(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1
    from jsonb_each(p) as e(key, value)
    where e.key not in ('google', 'bing', 'meta', 'pinterest', 'yandex')
       or jsonb_typeof(e.value) <> 'string'
       or (e.value #>> '{}') !~ '^([A-Za-z0-9_.:=+/-]{4,200})?$'
  );
$$;

create or replace function public.ad_events_valid(p jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1
    from jsonb_each(p) as e(key, value)
    where e.key not in ('article_view', 'article_read', 'search', 'share', 'sponsor_click')
       or jsonb_typeof(e.value) <> 'object'
       or exists (select 1 from jsonb_object_keys(e.value) as f(name) where f.name not in ('on', 'googleAdsLabel', 'linkedinId', 'xEventId'))
       or jsonb_typeof(coalesce(e.value -> 'on', 'false'::jsonb)) <> 'boolean'
       or coalesce(e.value ->> 'googleAdsLabel', '') !~ '^([A-Za-z0-9_-]{4,40})?$'
       or coalesce(e.value ->> 'linkedinId', '') !~ '^([0-9]{3,12})?$'
       or coalesce(e.value ->> 'xEventId', '') !~ '^(tw-[a-z0-9]{3,12}-[a-z0-9]{3,12})?$'
  );
$$;

-- ---------------------------------------------------------------- ad settings

alter table public.ad_settings
  add column if not exists tracking jsonb not null default '{}'::jsonb,
  add column if not exists verification jsonb not null default '{}'::jsonb,
  add column if not exists events jsonb not null default '{}'::jsonb;

alter table public.ad_settings drop constraint if exists ad_settings_tracking_check;
alter table public.ad_settings drop constraint if exists ad_settings_verification_check;
alter table public.ad_settings drop constraint if exists ad_settings_events_check;
alter table public.ad_settings add constraint ad_settings_tracking_check check (public.ad_tracking_valid(tracking));
alter table public.ad_settings add constraint ad_settings_verification_check check (public.ad_verification_valid(verification));
alter table public.ad_settings add constraint ad_settings_events_check check (public.ad_events_valid(events));

comment on table public.ad_settings is
  'One row: ads switch, consent, AdSense, Meta Pixel, other pixels (tracking), conversion events, verification, extra code, ads.txt lines.';

-- ---------------------------------------------------------------- sponsor banners

create table if not exists public.sponsor_banners (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  placement text not null check (
    placement in ('top', 'home_middle', 'list', 'article_inline_1', 'article_inline_2', 'article_end', 'article_rail', 'footer')
  ),
  media_id uuid not null references public.media (id) on delete restrict,
  mobile_media_id uuid references public.media (id) on delete restrict,
  link_url text not null check (char_length(link_url) <= 2000 and link_url ~ '^(https?://\S+|/\S*)$'),
  starts_at timestamptz,
  ends_at timestamptz,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

comment on table public.sponsor_banners is
  'Sponsor banners: a media library image (and an optional one for phones), a link, a place on the site, optional dates.';

create index if not exists sponsor_banners_placement_idx on public.sponsor_banners (placement);
create index if not exists sponsor_banners_media_idx on public.sponsor_banners (media_id);
create index if not exists sponsor_banners_mobile_media_idx on public.sponsor_banners (mobile_media_id);

create table if not exists public.sponsor_stats (
  banner_id uuid not null references public.sponsor_banners (id) on delete cascade,
  day date not null,
  views integer not null default 0 check (views >= 0),
  clicks integer not null default 0 check (clicks >= 0),
  primary key (banner_id, day)
);

comment on table public.sponsor_stats is 'Views and clicks per sponsor banner per day (Asia/Jakarta). Written only by sponsor_count().';

drop trigger if exists sponsor_banners_updated_at on public.sponsor_banners;
create trigger sponsor_banners_updated_at before update on public.sponsor_banners for each row execute function public.set_updated_at();

alter table public.sponsor_banners enable row level security;
alter table public.sponsor_stats enable row level security;

drop policy if exists sponsor_banners_staff on public.sponsor_banners;
create policy sponsor_banners_staff on public.sponsor_banners for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
drop policy if exists sponsor_stats_read on public.sponsor_stats;
create policy sponsor_stats_read on public.sponsor_stats for select to authenticated using ((select public.is_staff()));

revoke all on public.sponsor_banners, public.sponsor_stats from anon;
revoke insert, update, delete, truncate on public.sponsor_stats from authenticated;

-- True while a banner may show: switched on and inside its dates.
create or replace function public.sponsor_is_live(p_enabled boolean, p_starts_at timestamptz, p_ends_at timestamptz)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_enabled and (p_starts_at is null or p_starts_at <= now()) and (p_ends_at is null or p_ends_at > now());
$$;

-- ---------------------------------------------------------------- what the site reads

-- The Plan 5 function plus pixels, conversion events, verification codes and the live banner of each place.
-- Pixels, events and banners only while ads are on; verification codes always (like the Plan 5 tags).
create or replace function public.site_ads()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'enabled', s.enabled,
    'consentRequired', s.consent_required,
    'privacyUrl', s.privacy_url,
    'label', s.label,
    'adsenseClient', s.adsense_client,
    'verificationMeta', s.verification_meta,
    'verification', s.verification,
    'adsTxt', s.ads_txt,
    'adsenseAuto', s.enabled and s.adsense_auto,
    'metaPixelId', case when s.enabled then s.meta_pixel_id else '' end,
    'headCode', case when s.enabled then s.head_code else '' end,
    'bodyCode', case when s.enabled then s.body_code else '' end,
    'tracking', case when s.enabled then s.tracking else '{}'::jsonb end,
    'events', case when s.enabled then coalesce((
      select jsonb_object_agg(e.key, e.value - 'on')
      from jsonb_each(s.events) as e(key, value)
      where coalesce((e.value ->> 'on')::boolean, false)
    ), '{}'::jsonb) else '{}'::jsonb end,
    'slots', case when s.enabled then coalesce((
      select jsonb_agg(jsonb_build_object(
        'placement', a.placement,
        'kind', a.kind,
        'adsenseSlot', a.adsense_slot,
        'adsenseFormat', a.adsense_format,
        'adsenseLayoutKey', a.adsense_layout_key,
        'gptPath', a.gpt_path,
        'gptSizes', a.gpt_sizes,
        'html', a.html,
        'heightMobile', a.height_mobile,
        'heightDesktop', a.height_desktop,
        'paragraph', a.paragraph
      ) order by a.placement)
      from public.ad_slots a
      where a.enabled and (a.kind <> 'adsense' or s.adsense_client <> '')
    ), '[]'::jsonb) else '[]'::jsonb end,
    'banners', case when s.enabled then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'name', b.name,
        'placement', b.placement,
        'link', b.link_url,
        'image', public.site_image(b.media_id),
        'mobileImage', public.site_image(b.mobile_media_id),
        'paragraph', coalesce((select a.paragraph from public.ad_slots a where a.placement = b.placement), 3)
      ) order by b.placement)
      from (
        select distinct on (x.placement) x.*
        from public.sponsor_banners x
        where public.sponsor_is_live(x.enabled, x.starts_at, x.ends_at)
        order by x.placement, coalesce(x.starts_at, x.created_at) desc, x.created_at desc
      ) b
      where public.site_image(b.media_id) is not null
    ), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.ad_settings s;
$$;

-- Counts one view or click of a banner (from /api/sponsor, secret key). Only for banners that are live, or ended in
-- the last 10 minutes (pages are cached for a few minutes). Returns whether it counted.
create or replace function public.sponsor_count(p_id uuid, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_kind is null or p_kind not in ('view', 'click') then
    return false;
  end if;
  if not exists (
    select 1
    from public.sponsor_banners b
    cross join public.ad_settings s
    where b.id = p_id
      and s.enabled
      and b.enabled
      and (b.starts_at is null or b.starts_at <= now())
      and (b.ends_at is null or b.ends_at > now() - interval '10 minutes')
  ) then
    return false;
  end if;
  insert into public.sponsor_stats as t (banner_id, day, views, clicks)
  values (p_id, v_day, (p_kind = 'view')::int, (p_kind = 'click')::int)
  on conflict (banner_id, day) do update
    set views = t.views + excluded.views,
        clicks = t.clicks + excluded.clicks;
  return true;
end;
$$;

revoke all on function public.sponsor_count(uuid, text) from public, anon, authenticated;
grant execute on function public.sponsor_count(uuid, text) to service_role;

-- The Newsroom report: totals per banner and per day between two days (at most 366 days).
create or replace function public.sponsor_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.newsroom_allowed() then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'bad_range' using errcode = '22023';
  end if;
  return jsonb_build_object(
    'banners', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', b.id,
        'name', b.name,
        'placement', b.placement,
        'views', coalesce(t.views, 0),
        'clicks', coalesce(t.clicks, 0)
      ) order by coalesce(t.views, 0) desc, b.name)
      from public.sponsor_banners b
      left join (
        select st.banner_id, sum(st.views)::bigint as views, sum(st.clicks)::bigint as clicks
        from public.sponsor_stats st
        where st.day between p_from and p_to
        group by st.banner_id
      ) t on t.banner_id = b.id
    ), '[]'::jsonb),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('day', d.day, 'views', coalesce(t.views, 0), 'clicks', coalesce(t.clicks, 0)) order by d.day)
      from (select g::date as day from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') as g) d
      left join (
        select st.day, sum(st.views)::bigint as views, sum(st.clicks)::bigint as clicks
        from public.sponsor_stats st
        where st.day between p_from and p_to
        group by st.day
      ) t on t.day = d.day
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.sponsor_report(date, date) from public, anon;
grant execute on function public.sponsor_report(date, date) to authenticated, service_role;

-- ---------------------------------------------------------------- media library

-- Images used by sponsor banners count as used (added to the Plan 6 version), so they cannot be deleted.
create or replace function public.media_usage(p_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
begin
  if not public.newsroom_allowed() then
    raise exception 'not_staff' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(u.item order by u.item ->> 'kind', u.item ->> 'title')
    from (
      select jsonb_build_object(
        'kind', 'article',
        'id', a.id,
        'title', a.title,
        'status', a.status,
        'role', case when a.lead_media_id = p_id then 'lead' when a.seo ->> 'ogMediaId' = p_id::text then 'social' else 'body' end
      ) as item
      from public.articles a
      where a.lead_media_id = p_id
         or a.seo ->> 'ogMediaId' = p_id::text
         or exists (select 1 from public.body_media_ids(a.body) m where m = p_id)
      union all
      select jsonb_build_object('kind', 'page', 'id', pg.id, 'title', pg.title, 'status', pg.status, 'role', 'body')
      from public.pages pg
      where exists (select 1 from public.body_media_ids(public.page_body(pg.blocks)) m where m = p_id)
      union all
      select jsonb_build_object('kind', 'author', 'id', au.id, 'title', au.name, 'status', null, 'role', 'photo')
      from public.authors au
      where au.photo_media_id = p_id
      union all
      select jsonb_build_object('kind', 'banner', 'id', b.id, 'title', b.name, 'status', null, 'role', 'banner')
      from public.sponsor_banners b
      where b.media_id = p_id or b.mobile_media_id = p_id
    ) u
  ), '[]'::jsonb);
end;
$$;

-- The media library list (Plan 3) now counts pages, social images and sponsor banners as uses too.
create or replace function public.newsroom_media(
  p_query text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_pattern text := '%' || replace(replace(replace(coalesce(p_query, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  v_result jsonb;
begin
  if not public.newsroom_allowed() then
    raise exception 'not_staff' using errcode = '42501';
  end if;

  with uses as (
    select media_id, count(distinct owner) as n
    from (
      select 'article:' || a.id as owner, a.lead_media_id as media_id from public.articles a where a.lead_media_id is not null
      union all
      select 'article:' || a.id, (a.seo ->> 'ogMediaId')::uuid from public.articles a
      where a.seo ->> 'ogMediaId' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      union all
      select 'article:' || a.id, m from public.articles a cross join lateral public.body_media_ids(a.body) m
      union all
      select 'page:' || pg.id, m from public.pages pg cross join lateral public.body_media_ids(public.page_body(pg.blocks)) m
      union all
      select 'author:' || au.id, au.photo_media_id from public.authors au where au.photo_media_id is not null
      union all
      select 'banner:' || b.id, b.media_id from public.sponsor_banners b
      union all
      select 'banner:' || b.id, b.mobile_media_id from public.sponsor_banners b where b.mobile_media_id is not null
    ) x
    group by media_id
  ),
  filtered as (
    select m.*
    from public.media m
    where coalesce(p_query, '') = ''
      or m.alt ilike v_pattern
      or m.caption ilike v_pattern
      or m.credit ilike v_pattern
      or m.original_name ilike v_pattern
  ),
  page as (
    select * from filtered order by created_at desc, id limit greatest(p_limit, 0) offset greatest(p_offset, 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'public_id', p.public_id,
        'format', p.format,
        'width', p.width,
        'height', p.height,
        'bytes', p.bytes,
        'alt', p.alt,
        'caption', p.caption,
        'credit', p.credit,
        'original_name', p.original_name,
        'created_at', p.created_at,
        'uses', coalesce(u.n, 0)
      ) order by p.created_at desc, p.id)
      from page p
      left join uses u on u.media_id = p.id
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.media_usage(uuid) from public, anon;
grant execute on function public.media_usage(uuid) to authenticated, service_role;
revoke all on function public.newsroom_media(text, integer, integer) from public, anon;
grant execute on function public.newsroom_media(text, integer, integer) to authenticated, service_role;
