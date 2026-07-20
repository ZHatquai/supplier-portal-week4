import Footer from './Footer.jsx'

// Check Your Inbox (v3.1) — static confirmation shown after a magic link is sent.
// No polling: the link in the email is what brings the supplier back in, on any
// device or browser, routed straight into the Gate by the session detected on load.
// This screen only holds the supplier while they go find the email.
export default function CheckInbox({ email, onChangeEmail, onHome }) {
  return (
    <>
      <div className="app-main">
        <div className="confirm-banner">
          <div className="confirm-banner-eyebrow">Check your inbox</div>
          <div className="confirm-banner-title">Your link is on its way.</div>
          <div className="confirm-banner-body">
            We sent a one-time link to {email ? <strong style={{ color: 'var(--tc-chalk)', fontWeight: 500 }}>{email}</strong> : 'your email'}.
            Open it to continue to the assessment. It may take a minute to arrive. The link works
            from any device or browser — open it wherever is easiest, and you will pick up right here.
          </div>
        </div>

        <div className="wizard-nav">
          <button type="button" className="tc-btn-ghost" onClick={onChangeEmail}>
            Use a different email
          </button>
          <div className="wizard-nav-hint">
            You can close this tab. Clicking the link brings you back — no password, no account.
          </div>
          <button type="button" className="tc-btn-secondary" onClick={onHome}>
            Return to portal home
          </button>
        </div>
      </div>
      <Footer />
    </>
  )
}
