# KayMX private beat studio

The existing static website remains public. `Docs/studio.html` is intentionally absent from public navigation and carries a noindex directive. The page is not a security boundary: Supabase Auth and row-level security (RLS) enforce all access. There is no password or service-role/secret key in the repository.

## Setup on a dedicated Supabase project

1. Apply `Studio/schema.sql` as a migration. It creates the single-owner allowlist, verified-owner RPC, private draft table, public preview catalogue and **separate private/public buckets**. Review all existing policies before using a non-dedicated project; permissive policies may combine with existing rules. Never change `kaymx-masters` to a public bucket.
2. In the **Supabase SQL editor**, insert the owner's actual Google email, not in GitHub:

   ```sql
   insert into kaymx_private.studio_owner (singleton, email)
   values (true, lower('OWNER_GOOGLE_EMAIL'))
   on conflict (singleton) do update set email = excluded.email;
   ```

   `kaymx_is_owner()` requires the authenticated user's verified email and a Google identity. No anonymous user can read the allowlist or private drafts. No client can assign itself owner.
3. Enable Google in Authentication > Providers. Create a Web OAuth client in Google Auth Platform with site origin `https://wav-kay-mx.onrender.com`, callback URL `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`, and a consent screen restricted to the intended owner while testing. In Supabase Auth URL Configuration, set Site URL `https://wav-kay-mx.onrender.com` and allow exactly `https://wav-kay-mx.onrender.com/studio.html` as the redirect URL. Paste the Google client ID and secret into the Supabase provider settings, never into the site files or Git. Test the Google login. Keep anonymous sign-ins off; unrelated accounts are rejected by RLS, even if OAuth permits creating them.
4. In `Docs/studio-config.js`, set the exact project URL and Supabase **publishable** or legacy anon key. The code rejects secret/service-role keys. Commit and Render will redeploy.
5. Open `https://wav-kay-mx.onrender.com/studio.html`, sign in with Google, upload a beat, select a range and publish. Visiting `/beats.html` without a session should show only public metadata and the generated WAV (up to 45 seconds). Verify unauthorized private storage download/list, private table access, insert/update/delete and owner RPC are denied. Verify another authenticated account also cannot access the originals. Never generate public signed URLs for masters.

## Limits and privacy

- Free Supabase storage includes 1 GB, with 50 MB per file; inactive free projects may pause. Storage and egress allowances apply to both masters and previews. The app rejects recordings over 15 minutes to keep mobile decoding manageable. Large uploads on unstable networks can time out and require retrying.
- Master is uploaded to `kaymx-masters` with an authenticated owner token. Audio is decoded locally on the owner's device, and its private waveform stored with the private draft. The admin can reload the private original to regenerate the excerpt after sign-in. The public store reads only `kaymx_public_beats` and `kaymx-previews`.
- The chosen excerpt is encoded as separate 32 kHz PCM WAV, with one-second linear fades. The length is limited to 2–45 seconds (two seconds is needed for both fades). All public previews can be downloaded or recorded; there is no technical way to prevent capture of playable sound. The full originals are not served by the public site and are never published to GitHub.
- Removing a catalogue entry removes the generated public preview object where possible; old public preview copies may have been downloaded/cached. The master remains private. Keep your own backup copy of the masters. This is a single-owner studio, not automatic payment or delivery.
