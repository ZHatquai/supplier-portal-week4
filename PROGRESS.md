# PROGRESS — The Corporate Supplier Sustainability Portal 2026

> Claude Code: read this file at the start of every session, before touching
> anything. Update it at every save point. Replace content — do not append.
> History lives in git.

**Session:** 4 — v3.1 magic-link email verification (Tier 3, D3+A2)
**Last updated:** 20 July 2026
**Live URL:** none yet [Rule: fill in after the first successful deploy]

## Current state
v3.1 built: a one-time magic-link email verification now sits between the Landing CTA
and the Supplier Gate. Access model A1 → A2, tier 2 → 3. The tool still writes only to
the `w4_`-prefixed tables in the shared "The Corporate Live Build" project; week 3's
unprefixed tables are untouched.

- **Database (live, `qdqvpctmotquybvtzwzs`):** RLS on `w4_suppliers` and
  `w4_submissions` moved from anon-insert-only to **authenticated-insert-only** via
  migration `w4_authenticated_insert_only` — the `anon` INSERT grant was revoked and
  both INSERT policies scoped to the `authenticated` role (renamed
  `authenticated insert w4_*`), `WITH CHECK (true)` kept. Verified: `anon` has neither
  grant nor policy; `authenticated` has INSERT only; no SELECT/UPDATE/DELETE for any
  role. `docs/supabase-setup.md` updated.
- **Auth:** Supabase Auth magic link (email OTP), open signup, no roles. Enabled by
  default on the project; SMTP (Resend) and the Auth redirect-URL allow-list are
  builder dashboard tasks, not code. The app never queries `auth.users`.
- **Frontend:** `src/lib/supabase.js` now persists the auth session
  (`persistSession`/`autoRefreshToken`/`detectSessionInUrl`) and exposes
  `sendMagicLink(email)` (`signInWithOtp`, `emailRedirectTo: window.location.origin`).
  New views `EmailEntry` (validate + send link + inline retry) and `CheckInbox` (static,
  no polling). `App.jsx` extends the view machine with `emailEntry`/`checkInbox`, reads
  the session on load and via `onAuthStateChange`, and routes a verified session
  straight to the Gate (covers the magic-link return and an already-verified reload).
  The Gate's contact-email field is pre-filled from the verified session and read-only;
  Landing's CTA now routes to Email Entry and its note copy reflects verification. The
  two inserts and the browser-generated `supplier_id`/no-read-back design are unchanged.
- **Verification:** `npm run build` passes. An 18-check Playwright walkthrough passes
  with all Supabase traffic intercepted (0 app JS errors): Landing → Email Entry;
  invalid email → inline error and no OTP sent; valid email → `signInWithOtp` (correct
  email + `redirect_to` origin) → Check Your Inbox referencing the address; a seeded
  verified session skips Email Entry → Gate with the email pre-filled and read-only and
  uneditable; consent gates Continue; EcoVadis No → `w4_suppliers` insert (carrying the
  verified email, `has_ecovadis=false`) → Door Selection; no GET/SELECT to either
  w4 table. Not yet deployed to Netlify.

## Last session
- Applied the `w4_authenticated_insert_only` migration and verified the new RLS state
  via `pg_policies`/`role_table_grants` and a rolled-back role simulation.
- Updated the Supabase client for magic-link sessions and added `sendMagicLink`.
- Built the Email Entry and Check Your Inbox views; wired session detection and routing
  in `App.jsx`; made the Gate email pre-filled/read-only; updated Landing CTA copy.
- Installed the governed v3.1 `CLAUDE.md` and `docs/product-spec.md`; updated
  `docs/supabase-setup.md` for the new auth + RLS.
- Ran the 18-check intercepted Playwright walkthrough (real supabase.co egress is
  blocked in the sandbox, so the true magic-link round trip is deferred to the deploy).

## Remaining work
- [ ] **Builder dashboard prerequisites (before/at deploy):** configure Supabase Auth
      SMTP (Resend) and add the site origin(s) to the Auth redirect-URL allow-list —
      the Netlify domain, and `http://localhost:5173` for local dev. Confirm the email
      provider is enabled.
- [ ] **Deploy to Netlify** (push to main → auto-deploy). Confirm `VITE_SUPABASE_URL`
      and `VITE_SUPABASE_ANON_KEY` are still set in the Netlify dashboard — no new env
      vars are needed for v3.1.
- [ ] **Confirm the live magic-link round trip** on the deployed site (acceptance
      criteria 2–8): send a link, open it (incl. from another device), land verified in
      the Gate, submit → `w4_suppliers`/`w4_submissions` rows created under the
      authenticated session; confirm the anon key alone can no longer insert. This could
      not be exercised locally because the sandbox egress blocks supabase.co.
- [ ] Record the Live URL above once deployed.
- [ ] Optional: run the Supabase QA skill to re-verify RLS + auth.
- [ ] Optional hardening: code-split SheetJS out of the ~742 KB main bundle.

## Build decisions
- **Session drives the Gate, not a typed value.** The Gate's email comes from
  `session.user.email` (read-only), not the address typed on Email Entry — so it is
  correct even when the magic link is opened on a different device/browser. The typed
  value is only used to personalise the Check Your Inbox screen.
- **Route on session appearance, only from pre-Gate views.** `App.jsx` advances to the
  Gate when a session is present and the current view is `landing`/`emailEntry`/
  `checkInbox`. It never redirects away from the Gate/doors/confirm on later auth events
  (e.g. token refresh), so an in-progress questionnaire is never interrupted. A
  `viewRef` lets the one-time auth subscription read the latest view without
  re-subscribing (StrictMode-safe with an `active` guard + unsubscribe).
- **RLS: authenticated-insert-only, `WITH CHECK (true)`.** Per spec §6 the DB does not
  enforce that `contact_email` matches the session email — the read-only Gate field is
  the only enforcement. Protection remains the absence of any SELECT path.
- **No new env vars.** Magic link uses the existing anon key; `emailRedirectTo` is the
  runtime `window.location.origin`, so the same build works locally and on Netlify
  provided the origin is in the Auth redirect allow-list.
- Carried over from v3.0: browser-generated `supplier_id` + no read-back;
  `door_used` stored as `door_1_guided`/`door_2_upload`; EcoVadis tab opened
  synchronously then pointed at ecovadis.com only after a successful insert; insert
  failure keeps the supplier in place with an inline retry, never routes onward without
  a saved record; env vars only via Netlify / gitignored `.env*`.

## Known issues
- **Local live-auth not exercisable here:** the sandbox egress policy blocks
  supabase.co, so the real magic-link email + redirect and the live authenticated
  inserts can only be confirmed on the Netlify deploy. Mitigated: the new RLS is
  verified at the DB via MCP, and the full frontend flow is verified with intercepted
  Supabase traffic (18/18 checks, seeded verified session).
- **Pre-existing object:** `public.rls_auto_enable()` (event trigger `ensure_rls`)
  auto-enables RLS on new `public` tables. Left untouched; advisor flags it as
  anon-executable SECURITY DEFINER but a direct RPC call is a no-op.
- SheetJS keeps the main bundle at ~742 KB (gzip ~230 KB). Acceptable; could
  code-split. The npm `xlsx@0.18.5` audit advisory from v2.0 still stands.
- Google Fonts load from CDN; falls back to Georgia/system fonts if blocked (the two
  benign `ERR_CONNECTION_RESET` console entries in the sandbox test run are this CDN).

## Notes for next session
None.
