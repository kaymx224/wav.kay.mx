-- Optional independent USD and GBP prices; preserve ZAR cents and all existing rows.
-- No changes to RLS, ownership, private audio or storage permissions.
begin;
alter table public.kaymx_studio_drafts
  add column if not exists price_usd_cents integer check (price_usd_cents between 0 and 999999999),
  add column if not exists price_gbp_pence integer check (price_gbp_pence between 0 and 999999999);
alter table public.kaymx_public_beats
  add column if not exists price_usd_cents integer check (price_usd_cents between 0 and 999999999),
  add column if not exists price_gbp_pence integer check (price_gbp_pence between 0 and 999999999);
commit;
