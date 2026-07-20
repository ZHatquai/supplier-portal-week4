# The Corporate Supplier Sustainability Portal 2026

## Identity
A public single-page portal that onboards Tier 1 suppliers into The Corporate's ESRS-aligned sustainability assessment, now gated by a one-time magic-link email verification before the mandatory Supplier Gate and guided/upload questionnaire.
Tier: 3 — every visitor proves ownership of a real email via magic link before any data is written; no returning-user accounts, no roles (D3+A2)
Spec version governed: v3.1 — the version of docs/product-spec.md these rules were derived from.
Position: Tool 2 of 2 in the "The Corporate Live Build" stack — shares the Supabase project with supplier-portal-week3 (Tier 2, unprefixed `suppliers`/`submissions` tables). This tool uses the existing `w4_`-prefixed schema and does not create it.

## Session Protocol
At the start of every session:
1. Pull the latest from main before reading anything else.
2. Check docs/product-spec.md: if its version is newer than the "Spec version governed" line in this file, STOP. Tell the builder to re-run the Project Governor on the revised spec before building.
3. Read PROGRESS.md in the project root — it is the current state of this build. If missing, recreate it with the structure at the end of this section, then continue.
4. Increment the session number and update the date in PROGRESS.md.
5. If "Notes for next session" has content: repeat it back to the builder, treat it as this session's priorities, then clear the section.

Save point — after completing any module, feature, fix, or schema/auth change:
1. Update PROGRESS.md: current state, remaining work, build decisions, known issues.
2. If the database or auth config was touched (any table, policy, or setting change), update docs/supabase-setup.md in the same save point.
3. Commit and push to main.
4. Tell the builder in one line: "Save point committed: [what changed]."
Do not start the next piece of work before the save point is pushed. Never end a session without one.

PROGRESS.md structure (for the recreate rule): status header (Session / Last updated / Live URL), Current state, Last session, Remaining work, Build decisions, Known issues, Notes for next session.

## Commands
```
npm install
npm run dev
npm run build
```

## Tech Stack
React · Vite · Tailwind CSS · Netlify · Supabase
Deployment: GitHub → Netlify, auto-deploys from main. Netlify MCP is not active — the builder enters environment variables in the Netlify dashboard; remind them before the first deploy.

## Arms
Export — browser only, no server function. Serves the static workbook The_Corporate_Supplier_Questionnaire_2026.xlsx from public assets as a download in Door 2. No data is populated into the file server-side.

No custom Email arm. The magic-link email is sent entirely by Supabase Auth's own `signInWithOtp` mechanism, routed through Resend SMTP configured directly in the Supabase dashboard (Project Settings → Auth → SMTP Settings). No Netlify Function or Edge Function code ever sends or touches this email.

## Environment Variables
VITE_SUPABASE_URL — Supabase: Project Settings → API → Project URL — Netlify env var
VITE_SUPABASE_ANON_KEY — Supabase: Project Settings → API → anon/public key — Netlify env var. RLS now requires an authenticated session for any insert; the anon key alone can no longer write to either table.

Resend SMTP credentials are entered directly in Supabase → Project Settings → Auth → SMTP Settings — never a Netlify env var, never in any project file, never written by Claude Code.

Key storage follows function placement: this project has no server functions, so both Supabase variables above are read only by the frontend at build time via Netlify env vars. No value ever appears in code or in any file committed to GitHub. Confirm both exist in Netlify before the first deploy.

## Supabase
Project: "The Corporate Live Build" (`qdqvpctmotquybvtzwzs`) — already exists, shared with the week-3 build. docs/supabase-setup.md is the schema source of truth — read it before any database or auth work, and never recreate tables or policies that already exist. Plan: Pro — always on (already active).

Tables this tool uses (unchanged in structure from v3.0):
w4_suppliers: id uuid PK, company_name, contact_name, contact_email, has_ecovadis boolean, created_at
w4_submissions: id uuid PK, supplier_id FK → w4_suppliers.id, door_used, answers jsonb, submitted_at

RLS — changed this session: revoke anon insert on both tables; grant insert to authenticated only. No SELECT/UPDATE/DELETE policy for either role on either table — the app never reads a row back; the browser still generates and carries the supplier id itself.

Auth: Supabase Auth, magic link (email OTP) — open signup, no invite list, no roles. Supabase's own `auth.users` table holds the verified email; the app never queries it directly. SMTP is builder-configured for Resend in the dashboard — not a Claude Code task.

Update docs/supabase-setup.md at every save point that touches the database or auth configuration.

## Hard Rules
- API keys never in any frontend file or GitHub commit. The anon key is public by design (RLS restricts what it can do) and is the only Supabase credential the frontend needs.
- Netlify Identity: never. Supabase Auth (magic link) is the only authentication system in this stack.
- RLS never disabled on either table — fix the policy or the query instead. The service role key is only ever used transiently via MCP during schema/auth setup, never written into any project file or used by the frontend.
- The database does not enforce that the inserted contact_email matches the verified session's email — this is an explicit, confirmed decision. The only enforcement is that the Gate's contact email field is read-only and pre-filled from the verified session. Do not add a database-level check without asking first.
- No uploaded file (Door 2) or in-progress form state may leave the browser except the two Supabase inserts. The Confirmation view stays built entirely from browser state — never add a Supabase read-back there.
- GDPR: consent checkbox and the confirmed data statement ("Your data will be stored securely and used only to verify that your submission comes from a real, reachable email address, and to track and manage supplier responses to The Corporate's Sustainability Assessment. You can request deletion at any time by contacting info@thecorporate.com.") required on the Gate before Continue can be clicked. Personal data: verified email (auth.users), company name, contact name, contact email. Deletion requests go to info@thecorporate.com and now require deleting both the w4_suppliers row (cascades to w4_submissions) and the matching auth.users entry — no in-app deletion flow.
- This tool shares a Supabase project with supplier-portal-week3. Protected tables — public.suppliers, public.submissions — must not be modified: no schema changes, no RLS changes, no auth changes. Query them only as documented in docs/supabase-setup.md.

## Project Structure
```
/                     ← root: CLAUDE.md, PROGRESS.md only
/src
  /components
  /lib                ← Supabase client
/docs                 ← product-spec.md, supabase-setup.md
/.claude/skills/the-corporate-brand/   ← brand skill (already installed)
/public/assets        ← The_Corporate_Supplier_Questionnaire_2026.xlsx
```

## Brand
Brand is governed by the the-corporate-brand skill at .claude/skills/the-corporate-brand/SKILL.md (already installed). Invoke it for the two new views (Email Entry, Check Your Inbox) exactly as everywhere else.
Hard rules that hold even if the skill is not loaded:
- Surfaces: Linen #EAE4D5, Chalk #F2F2F2, or White. Text: Ink #000000. Borders: Stone #B6B09F, 0.5px. Never Tailwind gray defaults.
- Accent: Acid Lime #C8F135 — maximum two uses per page, only against Ink #000000, never on a light background.
- Fonts: Playfair Display for headlines, DM Sans for body and labels (300 body, 500 labels/emphasis).
- Square corners (border-radius: 0), no shadows, no gradients. Error and validation states stay inside the palette — no red, no colour outside the brand tokens.

## Business Rules
- Landing's single CTA routes to Email Entry, not directly to the Gate.
- Email Entry: valid email triggers signInWithOtp; invalid email shows inline validation; send failure shows an inline error with retry.
- Check Your Inbox is a static confirmation screen with no polling; the magic link itself brings the supplier back in, on any device or browser, routed straight into the Gate.
- An already-verified session on reload skips Email Entry and goes straight to the Gate.
- The Gate's contact_email field is pre-filled from the verified session and read-only; it cannot be edited or retyped.
- Gate routing (unchanged from v3.0): EcoVadis = Yes inserts the w4_suppliers row, opens ecovadis.com in a new tab, and shows an on-screen acknowledgement; EcoVadis = No inserts the row and proceeds to Door Selection. Insert failure → inline error, retry, never route onward without a saved record.
- Engagement status is read by joining tables, not a status column (unchanged from v3.0): has_ecovadis = true with no submissions row → EcoVadis path; has_ecovadis = false with no submissions row → Gate completed, questionnaire not finished; has_ecovadis = false with a submissions row → complete.
- Every Gate visit creates a fresh w4_suppliers row — no matching or de-duplication by company. Carry the browser-generated supplier id through Door Selection into whichever door is used so the submissions insert links via supplier_id.
- Door 1 and Door 2 field validation, matching, and rejection logic are unchanged from v2.0/v3.0.

Out of scope — do not build:
- Resend-link button, cooldown, or rate-limit UI
- Any visible "verified" badge or indicator
- Database-level enforcement that contact_email matches the verified session email
- Any change to Door 1/Door 2 field logic, matching, or rejection rules
- Account pages, password creation, or any returning-user login experience
- Custom-branded magic-link email template
- Internal review dashboard for EHS/procurement
- Pre-loaded supplier roster or matching visits by company name
- Confirmation screen reading back from Supabase
- Retaining the original uploaded Door 2 file
- Automated email notification or confirmation
- Automated EcoVadis scorecard validation
- In-app data deletion flow

## Reference Docs
Read before building the related part:
- docs/product-spec.md — full view specs, logic, validation and matching rules, arm detail, acceptance criteria
- docs/supabase-setup.md — schema source of truth (existing — read first, update at every save point touching the database or auth)
- public/assets/The_Corporate_Supplier_Questionnaire_2026.xlsx — the single source of truth for Door 1's fields and Door 2's parser
- .claude/skills/the-corporate-brand/SKILL.md — full brand system
PROGRESS.md in the root is read at every session start per the Session Protocol.
