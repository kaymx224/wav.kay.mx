-- KayMX studio: install in a dedicated Supabase project. No service/secret keys needed in the website.
-- Configure the single allowed Google email separately in the SQL editor (see SETUP.md).
begin;
create schema if not exists kaymx_private;
revoke all on schema kaymx_private from public, anon, authenticated;
grant usage on schema kaymx_private to authenticated;
create table if not exists kaymx_private.studio_owner (
  singleton boolean primary key default true check (singleton),
  email text not null check (email = lower(email) and length(email) between 3 and 254)
);
alter table kaymx_private.studio_owner enable row level security;
revoke all on kaymx_private.studio_owner from anon, authenticated, public;

-- Uses verified Auth records, not user-editable metadata or client-side checks.
create or replace function kaymx_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
      join kaymx_private.studio_owner own on own.email = lower(u.email)
      join auth.identities i on i.user_id = u.id and i.provider = 'google'
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null
  );
$$;
revoke all on function kaymx_private.is_owner() from public, anon, authenticated;
grant execute on function kaymx_private.is_owner() to authenticated;
-- Exposed RPC is an invoker wrapper, with the privileged lookup in a non-exposed schema.
create or replace function public.kaymx_is_owner() returns boolean
language sql stable security invoker set search_path = '' as $$
  select kaymx_private.is_owner();
$$;
revoke all on function public.kaymx_is_owner() from public, anon, authenticated;
grant execute on function public.kaymx_is_owner() to authenticated;

create table if not exists public.kaymx_studio_drafts (
  id uuid primary key,
  owner_id uuid not null references auth.users(id),
  master_path text not null check (length(master_path) <= 250),
  original_name text not null check (length(original_name) <= 250),
  duration numeric not null check (duration >= 2 and duration <= 900),
  waveform jsonb not null check (jsonb_typeof(waveform) = 'array' and jsonb_array_length(waveform) <= 1000),
  title text not null check (length(title) between 1 and 150),
  genre text not null default '' check (length(genre) <= 80),
  subgenre text not null default '' check (length(subgenre) <= 80),
  musical_key text not null default '' check (length(musical_key) <= 40),
  bpm numeric check (bpm between 20 and 400),
  preview_start numeric not null default 0,
  preview_end numeric not null,
  created_at timestamptz not null default now(),
  check (preview_start >= 0 and preview_end <= duration and preview_end - preview_start >= 2 and preview_end - preview_start <= 45)
);
alter table public.kaymx_studio_drafts enable row level security;
revoke all on public.kaymx_studio_drafts from anon, public, authenticated;
grant select, insert, update, delete on public.kaymx_studio_drafts to authenticated;
drop policy if exists "Studio owner only" on public.kaymx_studio_drafts;
create policy "Studio owner only" on public.kaymx_studio_drafts for all to authenticated
using ((select kaymx_private.is_owner()) and owner_id = (select auth.uid()))
with check ((select kaymx_private.is_owner()) and owner_id = (select auth.uid()) and master_path like owner_id::text || '/' || id::text || '/master.%');

-- Only deliberately published metadata and the separately generated excerpt.
-- No original names, master paths, waveform arrays or owner tokens in this table.
create table if not exists public.kaymx_public_beats (
  id uuid primary key references public.kaymx_studio_drafts(id) on delete cascade,
  title text not null check (length(title) between 1 and 150),
  genre text not null check (length(genre) between 1 and 80),
  subgenre text not null default '' check (length(subgenre) <= 80),
  musical_key text not null default '' check (length(musical_key) <= 40),
  bpm numeric check (bpm between 20 and 400),
  preview_path text not null check (preview_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.wav$' and split_part(preview_path, '/', 1) = id::text),
  preview_seconds double precision not null check (preview_seconds between 2 and 45),
  published_at timestamptz not null default now()
);
alter table public.kaymx_public_beats enable row level security;
revoke all on public.kaymx_public_beats from public, anon, authenticated;
grant select on public.kaymx_public_beats to anon, authenticated;
grant insert, update, delete on public.kaymx_public_beats to authenticated;
drop policy if exists "Public catalogue read" on public.kaymx_public_beats;
create policy "Public catalogue read" on public.kaymx_public_beats for select to anon, authenticated using (true);
drop policy if exists "Studio owner catalogue writes" on public.kaymx_public_beats;
create policy "Studio owner catalogue writes" on public.kaymx_public_beats for all to authenticated using ((select kaymx_private.is_owner())) with check ((select kaymx_private.is_owner()));

-- Storage boundaries are enforced by Supabase, independently of the browser interface.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
('kaymx-masters', 'kaymx-masters', false, 50000000, array['audio/mpeg','audio/wav','audio/x-wav','audio/flac','audio/x-flac','audio/mp4','audio/aac','audio/ogg','audio/webm','application/octet-stream']),
('kaymx-previews', 'kaymx-previews', true, 6000000, array['audio/wav'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "KayMX owner masters" on storage.objects;
create policy "KayMX owner masters" on storage.objects for all to authenticated
using (bucket_id='kaymx-masters' and (select kaymx_private.is_owner()) and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id='kaymx-masters' and (select kaymx_private.is_owner()) and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "KayMX owner previews" on storage.objects;
create policy "KayMX owner previews" on storage.objects for all to authenticated
using (bucket_id='kaymx-previews' and (select kaymx_private.is_owner()))
with check (bucket_id='kaymx-previews' and (select kaymx_private.is_owner()) and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.wav$');
commit;
