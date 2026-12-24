import { Management, DeskNav, Glyph, type Tab } from './Management.tsx'
import { lazy, Suspense, useEffect, useState } from 'react'
import { useSession } from '../../webclient/src/use-session.ts'
import type { SessionController } from '../../webclient/src/use-session.ts'
import { t } from '../../webclient/src/labels.ts'
import { callTitle } from './call-title.ts'
import StaffDialog from './StaffDialog.tsx'
import CallQueue from './CallQueue.tsx'
import { useStaffStatus } from './use-staff-status.ts'
import { useLoginGrace } from './login-grace.ts'
import { armPendingRing, releasePendingRing } from './pending-ring.ts'
import '../../../shared/demo/staff.css'

const Call = lazy(() => import('./Call.tsx'))
const french = navigator.language.startsWith('fr')
const savedTab = (): Tab => location.hash === '#ads' ? 'ads' : location.hash === '#staff' ? 'staff' : 'calls'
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
  const [tab, showTab] = useState(savedTab)
  // The address keeps the page, so refreshing stays on it.
  function setTab(next: Tab) {
    showTab(next)
    history.replaceState(null, '', next === 'calls' ? '/' : '/#' + next)
  }
  // Undefined until the server answers.
  const [superstaff, setSuperstaff] = useState<boolean>()
  useEffect(() => {
    fetch('/manage').then(r => setSuperstaff(Boolean(r.ok && r.headers.get('content-type')?.includes('application/json')))).catch(() => setSuperstaff(false))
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
  const { name, devices, available, saving, setAvailable, refresh } = useStaffStatus(Boolean(session), expired)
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
    // The next person to sign in starts on the queue.
    history.replaceState(null, '', '/')
  }
  return <main className="staff-desk">
    <header>
      <Logo goHome={goHome} />
      <div className="desk-bar">
        {name && <span className="desk-name" title={name}>{name}</span>}
        {available !== undefined && <button className="desk-switch" disabled={controller.busy || saving} role="switch" aria-checked={available}
          onClick={() => setAvailable(!available)}>{status}<i /></button>}
        {!session && superstaff && <DeskNav tab={tab} change={setTab} busy={controller.busy} />}
        <button className="desk-logout" disabled={controller.busy} title={french ? 'Déconnexion' : 'Sign out'}
          aria-label={french ? 'Déconnexion' : 'Sign out'} onClick={() => setConfirmSignOut(true)}><Glyph name="Log out" /></button>
      </div>
    </header>
    {session ? <Suspense fallback={<p className="desk-loading" role="status">{t.connecting}</p>}>
      <Call autoStartMedia={mediaAccess === 'allowed'} session={session} role="agent" onFinish={finish} onRequestEnd={controller.requestEnd} onTokenRefresh={controller.refreshToken} />
    </Suspense> : controller.resuming || (superstaff === undefined && tab !== 'calls') ? <p className="desk-loading" role="status">{controller.resuming ? t.connecting : french ? 'Chargement…' : 'Loading…'}</p>
      : superstaff && tab !== 'calls' ? <Management key={tab} tab={tab} blocked={devices > 2} expired={expired} /> : <StaffQueue superstaff={Boolean(superstaff)} saving={saving} refreshStatus={refresh} available={available} setAvailable={setAvailable} controller={controller} expired={expired}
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

function StaffQueue({ controller, expired, mediaAccess, dismissNotice, available, saving, setAvailable, refreshStatus, superstaff }: {
  refreshStatus: () => void
  saving: boolean
  superstaff: boolean
  available?: boolean
  setAvailable: (next: boolean) => void
  controller: SessionController
  expired: () => void
  mediaAccess?: 'pending' | 'allowed' | 'unavailable'
  dismissNotice: () => void
}) {
  const { busy, message } = controller
  const grace = useLoginGrace()
  return <div className="desk-grid">
    <section id="queue" tabIndex={-1}>
      <div className="queue-heading">
        <h1>{french ? 'Répondre aux appels' : 'Answer Calls'}</h1>
      </div>
      {available === undefined ? <p role="status">{french ? 'Chargement…' : 'Loading…'}</p> : !available ? <>
        <div className="desk-away" data-superstaff={superstaff || undefined}>{superstaff && <Glyph name="Availability" />}
          <h3>{french ? 'Appels en pause' : superstaff ? 'Calls paused' : 'Calls Paused'}</h3>
          <p>{french ? 'Passez en mode disponible pour répondre aux appels.' : 'Set your status to available to join a call.'}</p>
          <button disabled={saving} onClick={() => setAvailable(true)}>{superstaff && <Glyph name="Call" />}{french ? 'Passer en mode disponible' : 'Set available'}</button>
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
        {grace > 0 ? <div className="desk-empty">
          <span><Glyph name="Availability" /></span>
          <h2 role="status">{french ? 'Préparez-vous' : 'Get ready'}</h2>
          <p>{french ? `Les appels apparaîtront dans ${grace} s.` : `Calls will appear in ${grace} s.`}</p>
        </div> : <CallQueue wentAway={refreshStatus} endedRoom={controller.endedRoom} expired={expired} disabled={busy} answer={controller.answer} />}
      </>}
    </section>
  </div>
}
