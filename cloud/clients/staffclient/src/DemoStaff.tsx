import { Management, DeskNav, Glyph, type Tab } from './Management.tsx'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useSession } from '../../webclient/src/use-session.ts'
import type { SessionController } from '../../webclient/src/use-session.ts'
import { t } from '../../webclient/src/labels.ts'
import { callTitle } from './call-title.ts'
import StaffDialog from './StaffDialog.tsx'
import CallQueue from './CallQueue.tsx'
import { armPendingRing, releasePendingRing } from './pending-ring.ts'
import '../../../shared/demo/staff.css'

const Call = lazy(() => import('./Call.tsx'))
// Kept for this tab so a reload and the Call not found page show the real status.
const awayKey = 'helpbox.staff.away'
const french = navigator.language.startsWith('fr')
function Logo({ goHome }: { goHome: () => void }) {
  return <a className="desk-logo" href="/" aria-label={t.backHome} onClick={event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    goHome()
  }}>Demo<img src="/assets/helpbox-logo.png" alt="HelpBox" /></a>
}

function EndCallDialog({ controller }: { controller: SessionController }) {
  const [ending, setEnding] = useState(false)
  const [failed, setFailed] = useState(false)
  async function end() {
    setFailed(false)
    setEnding(true)
    if (!await controller.endStaffCall()) {
      setFailed(true)
      setEnding(false)
    }
  }
  return <StaffDialog kind="end" title={french ? 'Raccrocher ?' : 'End this call?'}
    cancelLabel={t.stayOnCall} cancel={controller.stayOnCall} confirm={end} busy={ending}
    confirmLabel={ending ? (french ? 'Fermeture…' : 'Ending…') : french ? 'Raccrocher' : 'End call'}>
    <p>{french ? 'Vous reviendrez à la file d’attente.' : 'You will return to the call queue.'}</p>
    {failed && <p role="alert">{french ? 'Impossible de raccrocher. Réessayez.' : 'Couldn’t end the call. Try again.'}</p>}
  </StaffDialog>
}

export function StaffDesk({ expired, signOut }: { expired: () => void; signOut: () => Promise<boolean> }) {
  const [available, setAvailable] = useState(() => !sessionStorage.getItem(awayKey))
  useEffect(() => {
    if (available) sessionStorage.removeItem(awayKey)
    else sessionStorage.setItem(awayKey, '1')
  }, [available])
  const [tab, setTab] = useState<Tab>('calls')
  const [superstaff, setSuperstaff] = useState(false)
  useEffect(() => {
    fetch('/manage').then(r => { if (r.ok && r.headers.get('content-type')?.includes('application/json')) setSuperstaff(true) }).catch(() => {})
  }, [])
  const [name, setName] = useState('')
  useEffect(() => {
    fetch('/staff-session', { cache: 'no-store' }).then(r => {
      if (r.ok) setName(decodeURIComponent(r.headers.get('X-Staff-Name') || ''))
    }).catch(() => {})
  }, [])
  const [logout, setLogout] = useState<'idle' | 'busy' | 'failed'>('idle')
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [mediaAccess, setMediaAccess] = useState<'pending' | 'allowed' | 'unavailable'>('pending')
  const [dismissed, setDismissed] = useState(false)
  useEffect(() => {
    const unlock = () => armPendingRing()
    unlock()
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      releasePendingRing()
    }
  }, [])
  useEffect(() => {
    // Ask once per authenticated desk mount. Never keep a preview running in the queue.
    let active = true
    async function checkDevices() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
        stream.getTracks().forEach(track => track.stop())
        if (active) setMediaAccess('allowed')
      } catch {
        if (active) setMediaAccess('unavailable')
      }
    }
    const timer = window.setTimeout(checkDevices, 0)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [])
  const controller = useSession('agent', undefined, expired)
  const { session, finish } = controller
  const status = available ? (french ? 'Disponible' : 'Available') : (french ? 'Indisponible' : 'Unavailable')
  function goHome() {
    // Ending a call always returns to the queue, so only ask to end it.
    if (session) return controller.requestEnd()
    setTab('calls')
    window.scrollTo(0, 0)
  }
  async function confirmLogout() {
    setLogout('busy')
    // End the call first so the passenger is never left waiting for a signed-out agent.
    if ((session && !await controller.endStaffCall()) || !await signOut()) return setLogout('failed')
    sessionStorage.removeItem(awayKey)
  }
  return <main className="staff-desk">
    <header>
      <Logo goHome={goHome} />
      <div className="desk-bar">
        {name && <span className="desk-name" title={name}>{name}</span>}
        <button className="desk-switch" disabled={controller.busy} role="switch" aria-checked={available}
          onClick={() => setAvailable(!available)}>{status}<i /></button>
        {!session && superstaff && <DeskNav tab={tab} change={setTab} busy={controller.busy} />}
        <button className="desk-logout" disabled={controller.busy} title={french ? 'Déconnexion' : 'Sign out'}
          aria-label={french ? 'Déconnexion' : 'Sign out'} onClick={() => setConfirmSignOut(true)}><Glyph name="Log out" /></button>
      </div>
    </header>
    {session ? <Suspense fallback={<p className="desk-loading" role="status">{t.connecting}</p>}>
      <Call autoStartMedia={mediaAccess === 'allowed'} session={session} role="agent" onFinish={finish} onRequestEnd={controller.requestEnd} onTokenRefresh={controller.refreshToken} />
    </Suspense> : superstaff && tab !== 'calls' ? <Management key={tab} tab={tab} expired={expired} /> : <StaffQueue superstaff={superstaff} available={available} setAvailable={setAvailable} controller={controller} expired={expired}
      mediaAccess={dismissed ? undefined : mediaAccess} dismissNotice={() => setDismissed(true)} />}
    {confirmSignOut && <StaffDialog kind="signout" title={french ? 'Se déconnecter ?' : 'Sign out?'}
      cancel={() => { setConfirmSignOut(false); setLogout('idle') }}
      busy={logout === 'busy'} confirm={confirmLogout} confirmLabel={french ? 'Se déconnecter' : 'Sign out'}>
      {session && <p>{french ? 'L’appel en cours sera terminé.' : 'This will end the current call.'}</p>}
      {logout === 'failed' && <p role="alert">{french ? 'Déconnexion impossible. Réessayez.' : 'Could not sign out. Try again.'}</p>}
    </StaffDialog>}
    {session && !confirmSignOut && controller.leavePrompt && <EndCallDialog controller={controller} />}
  </main>
}

function StaffQueue({ controller, expired, mediaAccess, dismissNotice, available, setAvailable, superstaff }: {
  superstaff: boolean
  available: boolean
  setAvailable: (next: boolean) => void
  controller: SessionController
  expired: () => void
  mediaAccess?: 'pending' | 'allowed' | 'unavailable'
  dismissNotice: () => void
}) {
  const { busy, message } = controller
  return <div className="desk-grid">
    <section id="queue" tabIndex={-1}>
      <div className="queue-heading">
        <h1>{french ? 'Répondre aux appels' : 'Answer Calls'}</h1>
      </div>
      {!available ? <>
        <div className="desk-away" data-superstaff={superstaff || undefined}>{superstaff && <Glyph name="Availability" />}
          <h3>{french ? 'Appels en pause' : superstaff ? 'Calls paused' : 'Calls Paused'}</h3>
          <p>{french ? 'Passez en mode disponible pour répondre aux appels.' : 'Set your status to available to join a call.'}</p>
          <button onClick={() => setAvailable(true)}>{superstaff && <Glyph name="Call" />}{french ? 'Passer en mode disponible' : 'Set available'}</button>
        </div>
      </> : <>
        {mediaAccess === 'pending' && <div className="desk-inline-status" role="status" data-pending>
          {french ? 'Autorisez la caméra et le micro dans votre navigateur pour les activer en appel.'
            : 'Allow camera and microphone access in your browser to use both on calls.'}
        </div>}
        {mediaAccess === 'unavailable' && <div className="desk-inline-status" role="status">
          {french ? 'Vérifiez les autorisations de la caméra et du micro. Vous pouvez toujours répondre.'
            : 'Check camera and microphone permissions. You can still answer calls.'}
          <button type="button" aria-label={t.close} onClick={dismissNotice}>×</button>
        </div>}
        {message && <div className="desk-inline-status" role="status" data-ended={message === t.callEndedTitle}>
          {message === t.callEndedTitle
            ? callTitle(controller.endedRoom) + (french ? ' terminé.' : ' ended.')
            : message}
          <button type="button" aria-label={t.close} onClick={controller.clearMessage}>×</button>
        </div>}
        <CallQueue endedRoom={controller.endedRoom} expired={expired} disabled={busy} answer={controller.answer} />
      </>}
    </section>
  </div>
}
