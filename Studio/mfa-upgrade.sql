-- Upgrade existing single-owner security from Google OAuth to email/password + TOTP.
-- The owner must be manually created and their exact Auth UUID bound by the project admin.
begin;
alter table kaymx_private.studio_owner add column if not exists owner_user_id uuid references auth.users(id) on delete set null;

create or replace function kaymx_private.is_owner_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u
      join kaymx_private.studio_owner own on own.owner_user_id = u.id and own.email = lower(u.email)
      join auth.identities i on i.user_id = u.id and i.provider = 'email'
    where u.id = (select auth.uid()) and u.email_confirmed_at is not null and not u.is_anonymous
  );
$$;
revoke all on function kaymx_private.is_owner_account() from public, anon, authenticated;
grant execute on function kaymx_private.is_owner_account() to authenticated;

-- Enrollment eligibility is a boolean only; it gives no access to masters, drafts or publishing.
create or replace function public.kaymx_can_enroll() returns boolean
language sql stable security invoker set search_path = '' as $$
  select kaymx_private.is_owner_account();
$$;
revoke all on function public.kaymx_can_enroll() from public, anon, authenticated;
grant execute on function public.kaymx_can_enroll() to authenticated;

-- All existing data/storage write boundaries call this function. Password-only AAL1 is not enough.
-- Current server-managed auth session and verified TOTP factor are also required.
create or replace function kaymx_private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select kaymx_private.is_owner_account()
    and coalesce((select auth.jwt()->>'aal') = 'aal2', false)
    and exists (
      select 1 from auth.sessions s
        where s.user_id = (select auth.uid())
          and s.id::text = (select auth.jwt()->>'session_id')
          and (s.not_after is null or s.not_after > now())
    )
    and exists (
      select 1 from auth.mfa_factors f
        where f.user_id = (select auth.uid()) and f.factor_type = 'totp' and f.status = 'verified'
    );
$$;
revoke all on function kaymx_private.is_owner() from public, anon, authenticated;
grant execute on function kaymx_private.is_owner() to authenticated;

-- Explicit restrictive policy makes the draft boundary require AAL2 even if another
-- permissive policy is added later. Public catalogue reads remain open as intended.
drop policy if exists "Require MFA for drafts" on public.kaymx_studio_drafts;
create policy "Require MFA for drafts" on public.kaymx_studio_drafts as restrictive
for all to authenticated using ((select auth.jwt()->>'aal') = 'aal2')
with check ((select auth.jwt()->>'aal') = 'aal2');

-- Storage and public catalogue writes remain bound to is_owner() under their
-- owner-only policies. Public preview downloads are intentionally unaffected.
commit;
