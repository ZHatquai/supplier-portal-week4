# Product Spec — The Corporate Supplier Sustainability Portal 2026

**Version:** 3.1
**Date:** 20 July 2026
**Author:** Zyad Hatquai
**Status:** Confirmed

---

## Section 1 — Tool Summary

**Tool name:** The Corporate Supplier Sustainability Portal 2026

**What it does:** A public single-page portal that onboards Tier 1 suppliers into The Corporate's ESRS-aligned sustainability assessment. Suppliers land on an explainer, start their submission, prove they own a real, reachable email via a one-time magic link, then complete a mandatory Supplier Gate and either an EcoVadis handoff or a guided/upload questionnaire.

**Who uses it:** Tier 1 supplier contacts, arriving from a link sent directly by The Corporate's procurement or EHS team. No prior relationship with the portal — every visit is a first visit.

**Why it exists:** Procurement and EHS need supplier sustainability data captured and stored reliably. The open, no-login version made this hard to verify: there was no way to know a submission came from a real, reachable mailbox rather than a random or mistyped entry.

**Build status:** Iteration — previous version (v3.0) was fully open: no login, every Gate visit and completed questionnaire inserted anonymously via an insert-only anon key. This build adds exactly one thing: an email-verification step, via magic link, between "start submission" and the Gate. Nothing about the Landing page, the Gate fields themselves, EcoVadis routing, or Door 1/Door 2 logic changes.

---

## Section 2 — Classification

### Data Model

**Decision:** D3

| Label | This tool? |
|-------|-----------|
| D1 — Hardcoded | No |
| D2 — Session | No |
| D3 — Persisted | Yes |

**Reason:** Supplier submissions must persist after the browser tab closes so The Corporate's procurement and EHS teams can review them later — unchanged from v3.0.

**D3 triggers that apply:**
- [x] Data must be retrievable after the session ends
- [x] Multiple sessions contribute to the same dataset
- [ ] An audit trail or history is needed
- [ ] Data submitted by one person must be visible to another
- [ ] Results must be accessible via a URL after the session ends
- [ ] Files uploaded by users must be stored and retrievable later

---

### Access Model

**Decision:** A2

| Label | This tool? |
|-------|-----------|
| A1 — Public | No (changed from v3.0) |
| A2 — Authentication | Yes |
| A3 — Authorization | No |

**Reason:** Every visitor now proves ownership of a real, reachable email address via magic link before their submission is accepted. All verified visitors have identical permissions — there are no roles, no per-user data, and no returning-user account experience.

> **Promotion rule applied:** This tool was D3+A1 (Tier 2) in v3.0. Adding any login step — even a passwordless, one-time one — means the database now manages real authenticated sessions, not just anonymous inserts. That makes this D3+A2, which is Tier 3.

### Auth reason and signup model (required for A2)

**Auth reason:** Identity and continuity — the verified email is what matters here. This is not about keeping anyone out, and not about a returning-user account; it is a one-time proof that the mailbox behind a submission is real.

**Signup model:** Open — anyone may start and verify. Verification proves the mailbox; it does not gate who may participate.

---

### Tier

**Tier:** 3 (changed from Tier 2 in v3.0)

| Tier | D+A combination |
|------|----------------|
| 3 | D3+A2 |

---

### Standalone or Stack

**This tool is:** Part of a stack — shares the "The Corporate Live Build" Supabase project with the week-3 build (`supplier-portal-week3`). This tool owns the `w4_`-prefixed tables; week 3 owns the unprefixed `suppliers`/`submissions` tables. Neither build touches the other's tables. (Unchanged from v3.0 — see Section 4.)

---

## Section 3 — Arms

### AI API Arm
**Active:** No

### Export Arm
**Active:** Yes (unchanged from v3.0)

| Detail | Answer |
|--------|--------|
| Format | XLSX (existing static workbook, not generated) |
| What is exported | `The_Corporate_Supplier_Questionnaire_2026.xlsx`, served from public assets as a browser-only download in Door 2. No data is populated into the file server-side. |
| PDF design intent | N/A — not a PDF |

### Email Arm
**Active:** No, as a custom-built arm.

The magic-link email is sent by Supabase Auth's own built-in mechanism (`signInWithOtp`), not by a Netlify Function or a direct call to the Resend API. Supabase Auth's outgoing mail is configured to route through Resend's SMTP relay instead of Supabase's default sender, purely for deliverability — no application code sends this email.

| Detail | Answer |
|--------|--------|
| Trigger event | Supplier submits their email on the Email Entry screen |
| Recipient | The supplier themselves — the address they just typed |
| Email content | Supabase Auth's default magic-link template (subject/body editable later in the Supabase dashboard if desired — not part of this build) |
| File attachment in transit | No |
| Function placement | N/A — handled entirely by Supabase Auth, not a Netlify Function or Edge Function |

> **SMTP configuration is a manual, one-time dashboard step** (Supabase → Project Settings → Auth → SMTP Settings), not something Claude Code builds in code. See Section 11.

### Scheduled Automation Arm
**Active:** No

---

## Section 4 — Stack and Deployment

### All Tiers

| Detail | Answer |
|--------|--------|
| Frontend framework | React + Vite + Tailwind (unchanged) |
| Deployment target | Netlify (unchanged) |
| Netlify MCP | Not active — deployment is manual through the Netlify dashboard (unchanged from v3.0) |

**GitHub:** Existing repo, already connected to Netlify, auto-deploying from `main`. This spec, an updated CLAUDE.md, and an updated PROGRESS.md must be added to the repo root before the next Claude Code session (via the Project Governor).

---

### Supabase project

**Supabase project status:** Existing

**Supabase plan:** Pro — always on (unchanged)

| Detail | Answer |
|--------|--------|
| Project name | The Corporate Live Build |
| Project ID | `qdqvpctmotquybvtzwzs` |
| supabase-setup.md location | `docs/supabase-setup.md` in the project folder |

> Claude Code must read `docs/supabase-setup.md` before making any schema or auth changes. This session's changes are: (1) enable Supabase Auth with email/magic-link provider, configured for Resend SMTP; (2) change the RLS insert policy on `w4_suppliers` and `w4_submissions` from anon-insert-only to authenticated-insert-only. No new tables. Week 3's tables and week 3's anon-insert-only policies are untouched.

---

### Stack detail

**Stack name / Supabase project name:** The Corporate Live Build

**This tool's role in the stack:** Tool — week-4 public submission form (own `w4_` tables)

| Tool | Tier | Role in the stack |
|------|------|------------------|
| supplier-portal-week3 | 2 | Earlier build, unprefixed `suppliers`/`submissions` tables, anon-insert-only, untouched by this build |
| supplier-portal-week4 (this tool) | 3 (changed from 2) | Current build — `w4_`-prefixed tables, now authenticated-insert-only |

> Build order note: both tools' schemas already exist. This session only modifies this tool's auth/RLS configuration — it does not recreate the schema-creation step.

---

## Section 5 — Data Architecture

**What data is collected or stored in this tool:**

| Field name | Plain language label | Data type | Who provides it | Required? |
|-----------|---------------------|-----------|----------------|-----------|
| company_name | Company name | Text | Supplier (Gate) | Yes |
| contact_name | Contact name | Text | Supplier (Gate) | Yes |
| contact_email | Contact email | Text | Supplier — auto-filled and locked from the verified email, not re-typed | Yes |
| has_ecovadis | Has EcoVadis account | Boolean | Supplier (Gate) | Yes |
| created_at | Gate visit timestamp | Timestamp | Automatic | Yes |
| supplier_id (FK) | Links a submission to its Gate visit | UUID | Automatic (browser-generated, unchanged from v3.0) | Yes |
| door_used | Which questionnaire route was used | Text | Automatic | Yes |
| answers | Parsed/entered questionnaire answers | JSONB | Supplier (Door 1 or Door 2) | Yes |
| submitted_at | Questionnaire submission timestamp | Timestamp | Automatic | Yes |

No new fields versus v3.0. The verified email supplied to Supabase Auth is the same value stored as `contact_email` — it is not duplicated into a second column.

**Tables needed:** No new tables. `w4_suppliers` and `w4_submissions` are unchanged in structure from v3.0 (see `docs/supabase-setup.md`). Supabase Auth's own `auth.users` table is managed entirely by Supabase — the app never queries it directly.

**File storage:** No — unchanged. Door 2's upload is parsed entirely in the browser.

**Derived or calculated data:** No — unchanged.

---

## Section 6 — Access and Permissions

### Auth configuration

| Detail | Answer |
|--------|--------|
| Authentication method | Magic link — supplier receives a one-time link by email and clicking it signs them in; no password is ever created or stored |
| Signup model | Open — anyone can request a link; no invite list, no allow-list |

> **Privacy note:** The supplier's email address is now also held by Supabase Auth (`auth.users`) in addition to `w4_suppliers.contact_email`. Because signup is open and this is a public tool, this is in scope for GDPR — see Section 7.

### RLS rules — who can read and write what

| Table | User type | Can read | Can insert | Can update | Can delete |
|-------|----------|----------|------------|------------|------------|
| `w4_suppliers` | Unauthenticated (anon) | No | **No (changed from Yes in v3.0)** | No | No |
| `w4_suppliers` | Authenticated (verified via magic link) | No | Yes | No | No |
| `w4_submissions` | Unauthenticated (anon) | No | **No (changed from Yes in v3.0)** | No | No |
| `w4_submissions` | Authenticated (verified via magic link) | No | Yes | No | No |

> **Confirmed decision:** the database does **not** enforce that the inserted `contact_email` matches the verified session's email. The only enforcement is that the field is read-only and pre-filled in the UI. This was an explicit build choice, not an oversight — flag it if that changes later.

> No `SELECT` policy exists for either role on either table, same as v3.0 — the app never reads a row back; the browser still generates and carries the supplier `id` itself.

---

## Section 7 — GDPR

**GDPR outcome:** Applies

> **Scope note:** this tool has open signup (Section 6), so the email address collected by Supabase Auth during verification is in scope here, in addition to the personal data already collected on the Gate form.

**Personal data collected:** Email address (via magic-link verification), company name, contact name, contact email (same value as the verified email).

**Consent checkpoint on the form:** Yes — checkbox and data statement remain on the Gate, appearing after verification, before Continue can be clicked (unchanged position/mechanism from v3.0).

**Data statement text shown to users at the point of collection:**
> "Your data will be stored securely and used only to verify that your submission comes from a real, reachable email address, and to track and manage supplier responses to The Corporate's Sustainability Assessment. You can request deletion at any time by contacting info@thecorporate.com."

**Deletion mechanism:** Deletion requests go to info@thecorporate.com and are handled manually in the Supabase dashboard — locate by company name and/or contact email, delete the `w4_suppliers` row (cascades to `w4_submissions`), and separately delete the corresponding `auth.users` entry. No in-app deletion flow. (The manual `auth.users` deletion step is new versus v3.0 and must be documented for whoever processes these requests.)

---

## Section 8 — Screen and UI Structure

### Landing Page (unchanged from v3.0)
- **Purpose:** Explain what the assessment is and why the supplier is here, before asking for anything.
- **What is visible:** Explainer content (unchanged copy/layout), single CTA button.
- **User actions:** Read the explainer, click the CTA to begin.
- **What happens next:** Routes to the new Email Entry screen (changed from v3.0, where this CTA routed straight into the Gate).

### Email Entry (new)
- **Purpose:** Collect the supplier's email and trigger the magic link.
- **What is visible:** Short heading, one-line explanation that a one-time link is on its way, email field, "Send Link" button, inline validation (valid email format), inline error with retry if the send fails.
- **User actions:** Type email, submit.
- **What happens next:** On success, routes to Check Your Inbox. On failure (bad address, send error), stays on this screen with an inline error and lets them retry — never silently drops the attempt.

### Check Your Inbox (new)
- **Purpose:** Hold the supplier while they go find the email; the magic link itself brings them back in, on any device or browser.
- **What is visible:** Confirmation that a link was sent to the address they entered, a note that it may take a minute, and that clicking it brings them back here even from a different device.
- **User actions:** None required on this screen — the tab can be left open or closed.
- **What happens next:** Clicking the link in the email opens the portal with a verified session and routes automatically into the Supplier Gate.

### Supplier Gate (modified)
- **Purpose:** Collect company/contact details and route to EcoVadis or the doors — unchanged in purpose and field set from v3.0.
- **What is visible:** Company name, contact name, contact email (now pre-filled from the verified address and read-only), EcoVadis Yes/No, GDPR consent checkbox with the updated data statement, Continue button.
- **User actions:** Fill company name and contact name, select EcoVadis Yes/No, check consent, click Continue. Contact email cannot be edited.
- **What happens next:** EcoVadis = Yes → insert `w4_suppliers` row, open ecovadis.com in a new tab, show on-screen acknowledgement. EcoVadis = No → insert `w4_suppliers` row, proceed to Door Selection. Insert failure → inline error, retry, never route onward without a saved record. (All unchanged from v3.0 except that the insert now runs under an authenticated session rather than the anon key.)

### EcoVadis Acknowledgement, Door Selection, Door 1, Door 2 (unchanged from v3.0)
No changes to these views, their fields, their validation, or their logic.

---

## Section 9 — Logic and Calculations

Not applicable — Door 1/Door 2 field validation, matching, and rejection logic are unchanged from v2.0/v3.0 and are out of scope for this session.

---

## Section 10 — Brand and Visual Direction

**Brand reference:** the-corporate-brand skill, already installed at `.claude/skills/the-corporate-brand/SKILL.md`. Applies to the two new screens (Email Entry, Check Your Inbox) exactly as it applies everywhere else in the tool. No new visual direction needed.

---

## Section 11 — API and Credentials

| Service | What it does in this tool | Key required | Where key is stored |
|---------|--------------------------|-------------|-------------------|
| Supabase | Database + Auth (magic link) | Anon key (public, browser-safe) + Service role key (server-side/MCP only) | Netlify environment variables (anon key); service role key never leaves MCP |
| Resend | SMTP relay for Supabase Auth's magic-link email | API key / SMTP credentials | Entered directly in the **Supabase dashboard** (Project Settings → Auth → SMTP Settings) — not a Netlify env var, not app code, since no Netlify Function or Edge Function ever touches this key |

> **Security rule — unchanged:** no API key, token, or credential in any frontend file or GitHub commit. The Resend key here is a special case: it is configured once, directly in the Supabase dashboard, and Claude Code never writes it into any project file.

**Credentials readiness:**

| Credential | Status | Where to get it |
|-----------|--------|----------------|
| Supabase anon key | Already exists (unchanged from v3.0) | Supabase dashboard → Project Settings → API |
| Supabase service role key | Already exists (unchanged from v3.0) | Supabase dashboard → Project Settings → API |
| Resend API key / SMTP credentials | **Available** — builder confirmed | Resend dashboard → SMTP settings |

**Pre-build task for the builder (not Claude Code):** configure Supabase Auth's SMTP settings with the Resend credentials, and set the Auth redirect URL to this tool's Netlify domain, before or during the build session.

---

## Section 12 — Out of Scope

| Deferred feature | Reason it is deferred |
|-----------------|----------------------|
| Resend-link button, cooldown, or rate-limit UI | Not needed to validate the core change this session |
| Any visible "verified" badge or indicator | Not requested — verification is invisible to the supplier once complete |
| Database-level enforcement that submitted `contact_email` matches the verified session email | Explicit builder decision — UI lock (read-only field) is accepted as sufficient |
| Any change to Door 1/Door 2 field logic, matching, or rejection rules | Out of scope for this session — unchanged from v2.0/v3.0 |
| Account pages, password creation, or any returning-user login experience | Explicitly not wanted — this is one-time verification, not a login system |
| Custom-branded magic-link email template | Not part of this build — Supabase Auth's default template is used; can be revisited later as dashboard config, not a Claude Code task |
| Internal review dashboard for EHS/procurement | Deferred since v3.0 — may form a separate Tier 3 tool later |
| Pre-loaded supplier roster or matching visits by company name | Deferred since v3.0 |
| Retaining the original uploaded Door 2 file | Deferred since v3.0 |
| Automated email notification/confirmation after questionnaire submission | Deferred since v3.0 |
| Automated EcoVadis scorecard validation | Deferred since v3.0 |
| In-app data deletion flow | Deferred since v3.0 — manual process, now also covering `auth.users` |

---

## Section 13 — Acceptance Criteria

| # | What to verify | Expected result | Done? |
|---|---------------|-----------------|-------|
| 1 | Landing page CTA routes to Email Entry, not directly to the Gate | Clicking the CTA shows the Email Entry screen | [ ] |
| 2 | Email Entry validates and sends a magic link | Valid email triggers `signInWithOtp`; invalid email shows inline validation error; send failure shows inline error with retry | [ ] |
| 3 | Check Your Inbox screen appears after a successful send | Screen renders with the entered address referenced | [ ] |
| 4 | Clicking the magic link (including from a different device/browser) returns a verified session | User lands back in the app authenticated, routed into the Supplier Gate | [ ] |
| 5 | An already-verified session skips Email Entry on reload | Returning to the app mid-flow with a live session goes straight to the Gate | [ ] |
| 6 | Gate's contact email field is pre-filled and read-only | Field shows the verified email; cannot be edited | [ ] |
| 7 | Anon key can no longer insert into `w4_suppliers` or `w4_submissions` | Insert attempt with the anon key alone (no session) is rejected by RLS | [ ] |
| 8 | Authenticated (post-verification) insert into `w4_suppliers` succeeds | Row created with correct fields under an authenticated session | [ ] |
| 9 | EcoVadis Yes/No routing behaves exactly as in v3.0 | Yes → new tab + acknowledgement; No → Door Selection; both preceded by a successful save | [ ] |
| 10 | GDPR consent checkbox with updated data statement blocks Continue until checked | Form cannot submit without the checkbox | [ ] |
| 11 | Door 1 and Door 2 logic is unchanged | Existing v3.0 Playwright checks for these doors still pass | [ ] |
| 12 | Tool deploys and is accessible at the Netlify URL | Live URL loads correctly on desktop and mobile, no regression from v3.0 | [ ] |

---

## Section 14 — Build Path

**This tool's tier:** Tier 3 (changed from Tier 2)

### Pre-build steps

- [x] Tool Architect skill — interview complete, this spec confirmed
- [ ] Project Governor skill — updated CLAUDE.md and PROGRESS.md produced from this spec
- [ ] Updated product-spec.md, CLAUDE.md, PROGRESS.md pushed to the existing GitHub repo root
- [ ] Resend SMTP credentials entered in the Supabase dashboard (Project Settings → Auth → SMTP Settings) — builder task, before or during the build session
- [ ] Supabase Auth redirect URL set to this tool's Netlify domain — builder task, before or during the build session
- [ ] All credentials confirmed ready (Section 11) — Resend confirmed available

### Tier 3 — build session

- [ ] Open Claude Code in the project folder
- [ ] Claude Code reads product-spec.md, CLAUDE.md, and PROGRESS.md — including this session's "Notes for next session"
- [ ] **Supabase — existing project:** Claude Code reads `docs/supabase-setup.md`, connects to the existing project, reviews current schema before changing anything
- [ ] Claude Code enables Supabase Auth (email/magic-link provider) via MCP; confirms SMTP is builder-configured rather than configuring it itself
- [ ] Claude Code updates RLS policies on `w4_suppliers` and `w4_submissions`: revoke anon insert, grant authenticated-only insert
- [ ] Claude Code builds the Email Entry and Check Your Inbox views, and updates the Gate's contact email field to read-only/pre-filled
- [ ] Claude Code updates `docs/supabase-setup.md` to reflect the new auth configuration and RLS policies
- [ ] Test locally before deploying
- [ ] Push to main → Netlify deploys, then confirm environment variables are unchanged/still correct in the Netlify dashboard
- [ ] Optional post-build: run Supabase QA skill to verify RLS and auth configuration

---

## Section 15 — Open Questions

| Question | Who answers it | Blocking? |
|----------|---------------|-----------|
| Exact wording/branding of the Email Entry and Check Your Inbox screens (beyond what's specified here) | Builder, during build | No — Claude Code can propose copy consistent with the brand skill |
| Whether to later customize the Supabase Auth email template (subject/body) for brand consistency | Builder, future session | No — deferred, dashboard-only config |

---

## Section 16 — Tool Version History

| Version | Date | What changed in the tool |
|---------|------|--------------------------|
| v1.0 | (prior) | Initial build |
| v2.0 | (prior) | Prior iteration (referenced in CLAUDE.md brand skill install) |
| v3.0 | (prior) | Mandatory Supplier Gate replacing two-button choice; Supabase persistence via `w4_` tables; anon insert-only RLS |
| v3.1 | 20 July 2026 | Added mandatory email verification via magic link between "start submission" and the Supplier Gate. Access model moved A1 → A2; tier moved 2 → 3. RLS changed from anon-insert-only to authenticated-insert-only on both tables. Contact email field on the Gate is now pre-filled and locked to the verified address. No other view, logic, or routing changed. |

---

*This spec is written for Claude Code. It assumes zero prior context. Every decision, rule, and requirement is explicit enough that the builder can hand this document to Claude Code without a single verbal explanation.*
