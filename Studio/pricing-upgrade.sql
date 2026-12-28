-- Add optional prices in ZAR cents, preserving all existing drafts and publications.
-- Existing owner-only write and public catalogue read policies are unchanged.
begin;
alter table public.kaymx_studio_drafts
  add column if not exists price_cents integer check (price_cents between 0 and 999999999);
alter table public.kaymx_public_beats
  add column if not exists price_cents integer check (price_cents between 0 and 999999999);
commit;
