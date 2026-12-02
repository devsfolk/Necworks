-- After creating the first admin user in Supabase Auth, run:
-- insert into admins(email) values ('YOUR_EMAIL_HERE');

create extension if not exists pgcrypto;

create table if not exists public.admins (
  email text primary key
);
alter table public.admins enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admins
    where lower(public.admins.email) = lower(auth.jwt() ->> 'email')
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (name in ('page_view', 'machine_view', 'whatsapp_click', 'phone_click', 'email_click', 'quote_click', 'language_switch', 'machine_tab_click')),
  path text not null check (char_length(path) <= 200),
  label text check (label is null or char_length(label) <= 80),
  country text check (country is null or char_length(country) = 2),
  referrer_host text check (referrer_host is null or char_length(referrer_host) <= 100),
  lang text not null check (lang in ('en', 'ur')),
  device text not null check (device in ('mobile', 'desktop', 'tablet'))
);
alter table public.events enable row level security;

create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('machine', 'category', 'article', 'project', 'industry')),
  slug text not null,
  data jsonb not null,
  status text not null check (status in ('draft', 'published')),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (type, slug)
);
alter table public.content_items enable row level security;

drop policy if exists admins_select_admins on public.admins;
create policy admins_select_admins on public.admins
  for select to authenticated using (public.is_admin());
drop policy if exists admins_manage_admins on public.admins;
create policy admins_manage_admins on public.admins
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists events_insert_public on public.events;
create policy events_insert_public on public.events
  for insert to anon, authenticated with check (true);
drop policy if exists events_select_admins on public.events;
create policy events_select_admins on public.events
  for select to authenticated using (public.is_admin());

drop policy if exists content_items_select_published on public.content_items;
create policy content_items_select_published on public.content_items
  for select to anon, authenticated
  using (status = 'published' and (published_at is null or published_at <= now()));
drop policy if exists content_items_manage_admins on public.content_items;
create policy content_items_manage_admins on public.content_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.admins to authenticated;
grant select on public.content_items to anon;
grant select, insert, update, delete on public.content_items to authenticated;
grant insert on public.events to anon;
grant select, insert on public.events to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 1048576, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf']::text[])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects
  for select to public using (bucket_id = 'media');
drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'media' and public.is_admin());

create or replace function public.events_summary(days integer)
returns table (
  day date,
  name text,
  path text,
  country text,
  referrer_host text,
  event_count bigint
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  return query
  select date_trunc('day', e.created_at)::date,
         e.name,
         e.path,
         e.country,
         e.referrer_host,
         count(*)::bigint
  from public.events as e
  where e.created_at >= now() - make_interval(days => greatest(coalesce(days, 0), 0))
  group by date_trunc('day', e.created_at)::date, e.name, e.path, e.country, e.referrer_host
  order by date_trunc('day', e.created_at)::date desc, e.name, e.path;
end;
$$;

create or replace function public.purge_old_events(days integer)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count bigint;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  delete from public.events
  where created_at < now() - make_interval(days => greatest(coalesce(days, 0), 0));
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.events_summary(integer) from public;
grant execute on function public.events_summary(integer) to authenticated;
revoke all on function public.purge_old_events(integer) from public;
grant execute on function public.purge_old_events(integer) to authenticated;
