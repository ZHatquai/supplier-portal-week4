import { useState } from 'react'
import { sendMagicLink } from '../lib/supabase.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Email Entry (v3.1) — the first step after Landing. Collects the supplier's email
// and triggers a one-time magic link via Supabase Auth (signInWithOtp). A valid
// address routes to Check Your Inbox; an invalid one shows inline validation; a send
// failure shows an inline error and lets the supplier retry — the attempt is never
// silently dropped. No data is written here: the w4_suppliers row is created later,
// at the Gate, under the verified session.
export default function EmailEntry({ onSent, onBack }) {
  const [email, setEmail] = useState('')
  const [showError, setShowError] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')

  const formatError = !email.trim()
    ? 'Enter your email address.'
    : EMAIL_RE.test(email.trim())
      ? ''
      : 'Enter a valid email address.'

  const err = showError ? formatError : ''

  const handleSend = async () => {
    setSendError('')
    if (formatError) {
      setShowError(true)
      return
    }
    setSending(true)
    const { error } = await sendMagicLink(email.trim())
    setSending(false)
    if (error) {
      setSendError(
        'We could not send your link just now. Please check your connection and try again.',
      )
      return
    }
    onSent(email.trim())
  }

  return (
    <div className="app-main">
      <button type="button" className="app-backlink" onClick={onBack}>
        ← Back to portal home
      </button>

      <div className="app-view-header">
        <p className="tc-subhead">Verify Your Email</p>
        <h1 className="tc-h2">First, confirm your email.</h1>
        <p className="tc-body mt-md" style={{ color: 'var(--tc-stone)', maxWidth: 620 }}>
          We send a one-time link to your inbox. Open it to continue to the assessment. This
          confirms your submission comes from a real, reachable address. No password is created.
        </p>
      </div>

      <form onSubmit={(e) => e.preventDefault()}>
        <div className="field">
          <label className="field-label" htmlFor="email-entry">
            Your email <span className="field-required">· Required</span>
          </label>
          <div className={'field-control' + (err ? ' invalid' : '')}>
            <input
              id="email-entry"
              className="field-input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend()
              }}
              placeholder="name@company.com"
              autoComplete="email"
              autoFocus
              aria-invalid={!!err}
              aria-describedby={err ? 'email-entry-error' : undefined}
            />
          </div>
          {err && (
            <p className="field-error" id="email-entry-error">{err}</p>
          )}
        </div>
      </form>

      {/* Send failure — inline, retry-able, never silently dropped */}
      {sendError && (
        <div className="gate-submit-error" role="alert">
          {sendError}
        </div>
      )}

      <div className="wizard-nav">
        <button type="button" className="tc-btn-ghost" onClick={onBack}>Back</button>
        <div className="wizard-nav-hint">
          We use your email only to verify your submission and manage your response.
        </div>
        <button
          type="button"
          className="tc-btn-primary"
          onClick={handleSend}
          disabled={sending}
        >
          {sending ? 'Sending…' : 'Send Link'}
        </button>
      </div>
    </div>
  )
}
