# KayMX private beat studio

The existing static website remains public. `Docs/studio.html` is intentionally absent from public navigation and carries a noindex directive. The page is not a security boundary: Supabase Auth and row-level security (RLS) enforce all access. There is no password or service-role/secret key in the repository.

## Setup on a dedicated Supabase project

1. For a new project apply `Studio/schema.sql`. For the original Google-enabled studio apply `Studio/mfa-upgrade.sql` instead. It adds owner UUID binding and mandatory AAL2 without touching audio files or the public catalogue.
2. In Supabase Authentication → Users choose Add user → Create new user. Enter the owner's actual email, a strong password the owner chooses, and auto-confirm this manually created account. Do not expose the password, recovery credentials or TOTP secret to anyone. In Authentication → Sign In / Providers disable public signups and anonymous sign-ins; keep Email authentication and email confirmation enabled. In Authentication → Multi-Factor Authentication make sure TOTP enrollment and verification are enabled.
3. In the Supabase SQL editor, after verifying the manually created account belongs to the owner, bind its exact UUID to the private allowlist. Replace placeholders privately; never commit owner email, UUID or password to the repository:

   ```sql
   insert into kaymx_private.studio_owner (singleton, email, owner_user_id)
   select true, lower(u.email), u.id
   from auth.users u
   where u.id = 'OWNER_AUTH_UUID'::uuid
     and lower(u.email) = lower('OWNER_EMAIL')
     and u.email_confirmed_at is not null
     and exists (select 1 from auth.identities i where i.user_id=u.id and i.provider='email')
   on conflict (singleton) do update set email=excluded.email, owner_user_id=excluded.owner_user_id;
   ```

   Without the binding nobody can enroll through the studio or access masters. Password-only authorization checks return only enrollment eligibility; all private data, storage and publishing require a validated AAL2 session plus a verified TOTP factor. Public signup should remain disabled.
4. In `Docs/studio-config.js` set the exact project URL and Supabase **publishable** or legacy anon key; update the studio CSP connect-src to that exact project URL. Never embed a secret/service-role key. Commit and Render will redeploy.
5. Open `https://wav-kay-mx.onrender.com/studio.html` in your own browser, sign in with email/password, select Set up authenticator, scan the QR code or enter the setup key in a free authenticator app, then enter the six-digit code. Never share the QR or setup key. End-to-end verify upload and publish, and test a password-only session and signed-out visitor cannot reach private data. AAL2 is persisted in the tab session only; sign out when done. No automatic password reset is provided; manage password/factor recovery through Supabase administration. Keep a secure backup of the authenticator account in your chosen authenticator app.

## Limits and privacy

- Free Supabase storage includes 1 GB, with 50 MB per file; inactive free projects may pause. Storage and egress allowances apply to both masters and previews. The app rejects recordings over 15 minutes to keep mobile decoding manageable. Large uploads on unstable networks can time out and require retrying.
- Master is uploaded to `kaymx-masters` with an authenticated owner token. Audio is decoded locally on the owner's device, and its private waveform stored with the private draft. The admin can reload the private original to regenerate the excerpt after sign-in. The public store reads only `kaymx_public_beats` and `kaymx-previews`.
- The chosen excerpt is encoded as separate 32 kHz PCM WAV, with one-second linear fades. The length is limited to 2–45 seconds (two seconds is needed for both fades). All public previews can be downloaded or recorded; there is no technical way to prevent capture of playable sound. The full originals are not served by the public site and are never published to GitHub.
- Removing a catalogue entry removes the generated public preview object where possible; old public preview copies may have been downloaded/cached. The master remains private. Keep your own backup copy of the masters. This is a single-owner studio, not automatic payment or delivery.


## Beat pricing

Apply `Studio/pricing-upgrade.sql` once to an existing project. Price is stored as a nullable integer number of South African rand cents in both the private draft and published catalogue. Blank prices remain "Request quote"; zero is a valid listed price. Saving a draft changes its private price, publishing includes the price, and the Update public price button on published beats updates both rows without regenerating the preview. Existing drafts and public listings remain untouched. No checkout or payment processing is added.

### International pricing

Apply `Studio/international-pricing-upgrade.sql` after the original pricing upgrade on an existing project. Enter the ZAR base price in the Studio; USD and GBP are calculated from the latest available ECB reference rates via Frankfurter, rounded upward to whole multiples of 5 (an exact multiple stays unchanged). All are stored as integer minor units. Blank ZAR clears all three prices; zero remains zero in all currencies. A rate check is cached for up to 15 minutes during the studio session and Refresh rates forces a new request. The latest available business-day reference date is shown; rates older than seven days or unavailable/inconsistent data are rejected rather than inventing prices. The browser requests only the currency codes, never your beat price or credentials. Existing saved/public prices remain unchanged until you save or update them. Publish normally or select Update public prices to update all currencies without changing the audio. The public catalogue uses the visitor’s device time zone to default to ZAR in South Africa (and the rand currency area), GBP in the UK (and Crown Dependencies), or USD elsewhere. If the time zone is unavailable or generic, the explicit browser locale region is used, then USD. The Currency selector lets visitors override this and stores only their preference locally; it can be reset to Automatic. Each card shows only the active currency, and missing prices show Request quote. Sorting and Instagram licence requests use that same currency, with unpriced listings last. No location permission, external geolocation service, or live exchange-rate API is used. No checkout. The public store shows the saved regional prices; it does not recalculate prices for visitors.
