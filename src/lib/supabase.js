// Supabase client — the only network egress in this tool.
//
// Tier 3, A2: magic-link verification. Before the Gate, the supplier proves ownership
// of a real email via Supabase Auth (`signInWithOtp`). RLS now restricts INSERT on
// `w4_suppliers` and `w4_submissions` to the `authenticated` role — the anon key alone
// can no longer write (see docs/supabase-setup.md). Both env values come from Netlify
// build-time env vars — never hardcoded, never committed. See .env.example.
//
// The app never reads a row back: it generates the supplier id client-side and
// carries it forward, so no SELECT is ever attempted. The one credential the frontend
// needs remains the public anon key; a verified magic-link session upgrades the caller
// to the `authenticated` role for the two inserts.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Surface a clear console warning in a misconfigured deploy rather than a cryptic
// runtime error deep inside an insert.
if (!url || !anonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    'Supabase env vars missing: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY ' +
      '(Netlify → Environment variables). Gate and questionnaire submission will fail until they are set.',
  )
}

export const supabaseReady = Boolean(url && anonKey)

// Magic-link auth: the session must persist across the email redirect (the link opens
// the app in a fresh tab, possibly on another device) and across reloads, so a verified
// supplier lands straight in the Gate. detectSessionInUrl parses the token Supabase
// appends to the redirect URL; autoRefreshToken keeps the session alive during the visit.
export const supabase = createClient(url || '', anonKey || '', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

// Send the one-time magic link. Supabase Auth mails it (routed through the builder's
// Resend SMTP, configured in the dashboard). Open signup — any email may verify.
// emailRedirectTo is the current origin so the link returns to this deployment; the
// origin must be in Supabase Auth's redirect allow-list (builder dashboard task).
// Returns { error } — the caller shows an inline error and lets the supplier retry.
export async function sendMagicLink(email) {
  if (!supabaseReady) {
    return { error: new Error('Supabase is not configured for this deployment.') }
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin },
  })
  return { error }
}

// Generate a supplier id in the browser so the row can be inserted and linked to a
// later submission without ever needing to read it back (no SELECT policy exists).
export function newSupplierId() {
  return crypto.randomUUID()
}

// Insert the Gate row. Insert-only: no .select(), so no read-back is attempted.
// Returns { error } — the caller keeps the supplier on the Gate and lets them
// retry Continue if error is non-null (never route onward without a saved record).
export async function insertSupplier({ id, companyName, contactName, contactEmail, hasEcovadis }) {
  if (!supabaseReady) {
    return { error: new Error('Supabase is not configured for this deployment.') }
  }
  const { error } = await supabase.from('w4_suppliers').insert({
    id,
    company_name: companyName,
    contact_name: contactName,
    contact_email: contactEmail,
    has_ecovadis: hasEcovadis,
  })
  return { error }
}

// Insert the questionnaire row, linked to the Gate visit via supplier_id.
// door: 'door1' | 'door2' → stored as the workbook-agnostic door_used enum.
export async function insertSubmission({ supplierId, door, answers }) {
  if (!supabaseReady) {
    return { error: new Error('Supabase is not configured for this deployment.') }
  }
  const doorUsed = door === 'door1' ? 'door_1_guided' : 'door_2_upload'
  const { error } = await supabase.from('w4_submissions').insert({
    supplier_id: supplierId,
    door_used: doorUsed,
    answers,
  })
  return { error }
}
