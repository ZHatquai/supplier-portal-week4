import { useEffect, useRef, useState } from 'react'
import Nav from './components/Nav.jsx'
import Landing from './components/Landing.jsx'
import EmailEntry from './components/EmailEntry.jsx'
import CheckInbox from './components/CheckInbox.jsx'
import SupplierGate from './components/SupplierGate.jsx'
import EcovadisAck from './components/EcovadisAck.jsx'
import DoorSelection from './components/DoorSelection.jsx'
import Door1Wizard from './components/Door1Wizard.jsx'
import Door2Upload from './components/Door2Upload.jsx'
import Door2Review from './components/Door2Review.jsx'
import Confirmation from './components/Confirmation.jsx'
import { supabase, insertSubmission } from './lib/supabase.js'

// In-app navigation between views. All in-progress state lives in browser memory
// for the duration of the visit and is cleared when the tab closes. The only data
// that leaves the browser are the two Supabase inserts: one `w4_suppliers` row at the
// Gate, and (if a door is completed) one linked `w4_submissions` row. Nothing is read
// back — the id linking them is generated in the browser and carried forward.
//
// v3.1: a one-time magic-link email verification (Email Entry → Check Your Inbox)
// precedes the Gate. The verified Supabase Auth session is what unlocks the Gate; its
// email is what the Gate stores as contact_email (read-only). Clicking the link (on
// any device) returns here with a live session, which routes straight into the Gate.
const VIEWS = ['landing', 'emailEntry', 'checkInbox', 'gate', 'ecovadis', 'doors', 'door1', 'door2', 'review', 'confirm']

// Views shown before the supplier is verified. When a session appears while on one of
// these, we route to the Gate — covering both the magic-link return and an already-
// verified reload. We never redirect away from the Gate/doors/confirm on later auth
// events (e.g. a token refresh), so an in-progress questionnaire is never interrupted.
const PRE_GATE_VIEWS = ['landing', 'emailEntry', 'checkInbox']

export default function App() {
  const [view, setView] = useState('landing')
  const [session, setSession] = useState(null)
  const [enteredEmail, setEnteredEmail] = useState('')
  const [supplierId, setSupplierId] = useState(null)
  const [door1Answers, setDoor1Answers] = useState({})
  const [door2Result, setDoor2Result] = useState(null)
  const [submission, setSubmission] = useState(null)

  // Keep the latest view readable inside the auth callbacks without re-subscribing.
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  }, [view])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [view])

  const go = (next) => {
    if (VIEWS.includes(next)) setView(next)
  }
  const goHome = () => go('landing')

  // Auth: pick up an existing session on load, and listen for the sign-in that the
  // magic link produces (detectSessionInUrl parses the token, then fires SIGNED_IN).
  // In both cases, if we're still on a pre-Gate screen, advance to the Gate.
  useEffect(() => {
    let active = true
    const routeIfVerified = (currentSession) => {
      if (currentSession && PRE_GATE_VIEWS.includes(viewRef.current)) go('gate')
    }
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      routeIfVerified(data.session)
    })
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      routeIfVerified(nextSession)
    })
    return () => {
      active = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const setAnswer = (id, value) =>
    setDoor1Answers((prev) => ({ ...prev, [id]: value }))

  // Async submit: insert the linked `w4_submissions` row, then show the on-screen
  // Confirmation (built from browser state — never a read-back). If the insert
  // fails, return the error so the door keeps the answers and lets the supplier
  // retry, rather than losing the record.
  const submitDoor1 = async (answers) => {
    const { error } = await insertSubmission({ supplierId, door: 'door1', answers })
    if (error) return { error }
    setSubmission({ source: 'door1', answers, notes: {} })
    go('confirm')
    return { ok: true }
  }

  const submitDoor2 = async () => {
    const answers = door2Result?.answers || {}
    const { error } = await insertSubmission({ supplierId, door: 'door2', answers })
    if (error) return { error }
    setSubmission({ source: 'door2', answers, notes: door2Result?.notes || {} })
    go('confirm')
    return { ok: true }
  }

  if (view === 'landing') {
    return <Landing onBegin={() => go('emailEntry')} onHome={goHome} />
  }

  return (
    <>
      <Nav onHome={goHome} />
      <div className="app-shell">
        {view === 'emailEntry' && (
          <EmailEntry
            onSent={(email) => {
              setEnteredEmail(email)
              go('checkInbox')
            }}
            onBack={goHome}
          />
        )}

        {view === 'checkInbox' && (
          <CheckInbox
            email={enteredEmail}
            onChangeEmail={() => go('emailEntry')}
            onHome={goHome}
          />
        )}

        {view === 'gate' && (
          <SupplierGate
            email={session?.user?.email || ''}
            onContinue={({ supplierId: id }) => {
              setSupplierId(id)
              go('doors')
            }}
            onEcovadis={({ supplierId: id }) => {
              setSupplierId(id)
              go('ecovadis')
            }}
            onBack={goHome}
          />
        )}

        {view === 'ecovadis' && <EcovadisAck onHome={goHome} />}

        {view === 'doors' && (
          <DoorSelection
            onDoor1={() => go('door1')}
            onDoor2={() => go('door2')}
            onBack={() => go('gate')}
          />
        )}

        {view === 'door1' && (
          <Door1Wizard
            answers={door1Answers}
            onChange={setAnswer}
            onSubmit={submitDoor1}
            onBack={() => go('doors')}
          />
        )}

        {view === 'door2' && (
          <Door2Upload
            onMatched={(result) => {
              setDoor2Result(result)
              go('review')
            }}
            onBack={() => go('doors')}
          />
        )}

        {view === 'review' && door2Result && (
          <Door2Review
            result={door2Result}
            onSubmit={submitDoor2}
            onReupload={() => go('door2')}
          />
        )}

        {view === 'confirm' && submission && (
          <Confirmation submission={submission} onHome={goHome} />
        )}
      </div>
    </>
  )
}
