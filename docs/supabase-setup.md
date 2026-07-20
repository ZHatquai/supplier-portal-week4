# Supabase Setup — The Corporate Live Build (week-4 tables)

**Schema source of truth for the week-4 Supplier Sustainability Portal 2026.**
Read this first at the start of any session that touches the database, and update
it in the same save point as any table, policy, or config change.

> **Shared project.** This project is shared with the week-3 build
> (`supplier-portal-week3`). Week 3 owns the unprefixed `public.suppliers` and
> `public.submissions` tables; this week-4 build owns the `w4_`-prefixed tables
> documented below. The two builds never read or write each other's tables. Do not
> modify week 3's tables from this repo.

- **Project name:** The Corporate Live Build
- **Project ID / ref:** `qdqvpctmotquybvtzwzs`
- **Region:** eu-west-1
- **Postgres:** 17
- **Plan:** Pro — always on
- **Auth:** Not used. This tool is public (A1); the browser talks to Supabase with
  the anon key only. No Supabase Auth, no Netlify Identity.
- **Storage:** Not used. The Door 2 upload is parsed entirely in the browser; no
  file is ever written to Supabase Storage.

---

## State found before this build (week-4)

This build was created by duplicating the week-3 tool into a new repo/site that
shares the same Supabase project. Inspection via the Supabase MCP before adding the
week-4 tables found:

- **Week 3's application tables present:** `public.suppliers` and
  `public.submissions`, both with RLS enabled and live data. These belong to the
  week-3 build and are **left untouched** by this build.
- **The org-level RLS guardrail:** the event-trigger function
  `public.rls_auto_enable()` (wired to `ensure_rls` on `ddl_command_end`)
  automatically enables RLS on any new `public` table. The week-4 tables below were
  also created with RLS enabled explicitly, so they do not depend on the guardrail.

The week-4 tables are `w4_`-prefixed to sit alongside week 3's tables in the same
project without collision. **Nothing pre-existing was modified or removed.**

---

## Tables created by this build

### `public.w4_suppliers`

One row per Supplier Gate visit — created the moment someone completes the Gate,
regardless of which path they then take. A fresh row is created on every visit; no
matching or de-duplication against prior visits by the same company.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` | Primary key. Default `gen_random_uuid()`, but the browser supplies its own `crypto.randomUUID()` on insert (see "How the frontend inserts" below). |
| `company_name` | `text` | Not null. |
| `contact_name` | `text` | Not null. Personal data (GDPR). |
| `contact_email` | `text` | Not null. Personal data (GDPR). |
| `has_ecovadis` | `boolean` | Not null. `true` = routed to EcoVadis, `false` = proceeded to the doors. |
| `created_at` | `timestamptz` | Not null, default `now()`. |

### `public.w4_submissions`

One row per completed questionnaire. Created only if the supplier finishes Door 1 or
Door 2 — never for the EcoVadis path.

| Column | Type | Notes |
|--------|------|-------|
| `id` | `uuid` | Primary key, default `gen_random_uuid()`. |
| `supplier_id` | `uuid` | Not null. FK → `w4_suppliers.id`, `ON DELETE CASCADE`. |
| `door_used` | `text` | Not null. `CHECK (door_used in ('door_1_guided','door_2_upload'))`. |
| `answers` | `jsonb` | Not null. The parsed/entered S1–S7 answers. |
| `submitted_at` | `timestamptz` | Not null, default `now()`. |

Index: `w4_submissions_supplier_id_idx` on `(supplier_id)`.

**Reading engagement status (no status column):** join `w4_suppliers` to `w4_submissions`.
`has_ecovadis = true` → that visit went to EcoVadis, nothing further expected.
`has_ecovadis = false` with no `w4_submissions` row → Gate completed, questionnaire not
finished. `has_ecovadis = false` with a `w4_submissions` row → complete.

---

## Row-Level Security — anon insert-only

Both tables are **insert-only for the `anon` (and `authenticated`) roles**, enforced
at two levels:

1. **Grants:** all privileges revoked from `anon`/`authenticated`, then only
   `INSERT` granted back. No `SELECT`/`UPDATE`/`DELETE` grant exists.
2. **RLS:** enabled on both tables, with a single `INSERT` policy each
   (`WITH CHECK (true)`). With no SELECT/UPDATE/DELETE policy, those operations are
   default-denied even if a grant were ever re-added.

| Table | Policy | Command | Roles | Check |
|-------|--------|---------|-------|-------|
| `w4_suppliers` | `anon insert w4_suppliers` | INSERT | anon, authenticated | `true` |
| `w4_submissions` | `anon insert w4_submissions` | INSERT | anon, authenticated | `true` |

**Verified** (session 2) by simulating the `anon` role in a rolled-back transaction:
insert into both tables succeeded; `select`, `update`, and `delete` each returned
`permission denied for table …`. No test data persisted.

> **Advisor note:** `get_advisors` reports `rls_policy_always_true` WARNs on both
> INSERT policies. This is expected and accepted for this tool: there is no login
> and no per-row ownership, so a public supplier form must accept any insert. The
> protection that matters — no read-back through the anon key — comes from the
> absence of a SELECT policy/grant, which is verified above. Do **not** "fix" these
> by adding restrictive checks that would block legitimate Gate/questionnaire
> inserts.

Two further advisor WARNs concern the pre-existing `rls_auto_enable()` SECURITY
DEFINER function being executable by anon/authenticated. It is an event-trigger
function; invoking it directly over RPC does nothing (it only has effect inside a
DDL event-trigger context). It was not created by this build and is left untouched.

---

## How the frontend inserts (insert-only, no read-back)

Because the anon role cannot `SELECT`, the app never reads a row back. Instead the
browser **generates the supplier `id` client-side** (`crypto.randomUUID()`) and
sends it in the Gate insert, then carries that same id through Door Selection into
whichever door is used, so the `w4_submissions` insert links via `supplier_id` — with
no SELECT needed anywhere.

- Gate → `insert into w4_suppliers { id, company_name, contact_name, contact_email, has_ecovadis }`
- Door completion → `insert into w4_submissions { supplier_id: <that id>, door_used, answers }`

Inserts use the Supabase JS client **without** `.select()`, so no read-back is
attempted. The Confirmation view is built entirely from browser state and never
queries Supabase (acceptance criterion 9).

---

## Client configuration

The frontend reads two build-time environment variables, both set as **Netlify
dashboard environment variables** — never committed to the repo:

| Variable | Value |
|----------|-------|
| `VITE_SUPABASE_URL` | `https://qdqvpctmotquybvtzwzs.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | anon/public key from Supabase → Project Settings → API |

The anon key is public by design (RLS restricts it to inserts) but is still kept out
of every committed file, as a Netlify env var only. The service role key is never
used by the frontend and never written to any project file; it is used only
transiently by the Supabase MCP during schema setup. If both env vars are ever
absent from a build, `supabaseReady` is false: the app renders normally but Gate and
questionnaire inserts fail with an inline retry message and no row is written.

---

## Migrations applied

| Name | What it did |
|------|-------------|
| `create_suppliers_and_submissions_insert_only` | (week-3 build) Created `suppliers` and `submissions`, the FK + check constraint + index, revoked all and granted insert-only to anon/authenticated, enabled RLS, and added the two INSERT policies. |
| `create_w4_suppliers_and_submissions_insert_only` | (this build) Created `w4_suppliers` and `w4_submissions`, the FK + check constraint + index, revoked all and granted insert-only to anon/authenticated, enabled RLS, and added the two INSERT policies. Week 3's tables untouched. |

## Manual deletion (GDPR)

Deletion requests go to info@thecorporate.com and are handled by The Corporate's team
directly in the Supabase dashboard: locate the record by company name and/or contact
email, delete the `w4_suppliers` row — the linked `w4_submissions` row is removed via
`ON DELETE CASCADE`. No in-app deletion flow exists.
