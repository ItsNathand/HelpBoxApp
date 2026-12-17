import { lazy, Suspense, useState } from 'react'
import { useSession } from '../../webclient/src/use-session.ts'
import { t } from '../../webclient/src/labels.ts'
import StaffAuth from './Auth.tsx'
import CallQueue from './CallQueue.tsx'
import './demo.css'

const Call = lazy(() => import('./Call.tsx'))
const french = navigator.language.startsWith('fr')
const updates = french ? [
  ['ALERTE', 'Interruption près de Londres', 'Vérifiez le trafic avant de conseiller les voyageurs.'],
  ['HORAIRES', 'Changements d’horaires', 'Confirmez les nouveaux départs avant de réserver.'],
  ['ASSISTANCE', 'Correspondances manquées', 'Vérifiez le billet avant de proposer des options.'],
] : [
  ['SERVICE ALERT', 'London track outage', 'Check service status before advising passengers.'],
  ['TIMETABLE', 'Timetable changes', 'Confirm the new departures before rebooking.'],
  ['PASSENGER SUPPORT', 'Missed connections', 'Check the passenger’s ticket before offering options.'],
]

function Logo() {
  return <span className="desk-logo">Demo<img src="/assets/helpbox-logo.png" alt="HelpBox" /></span>
}

function ClientSupport() {
  return <a className="desk-support" href={import.meta.env.VITE_CLIENT_URL}>{french ? 'Retour au support client' : 'Back to client support'} <span>↗</span></a>
}

export function StaffEntry({ signIn }: { signIn: (token: string) => void }) {
  const [login, setLogin] = useState(false)
  if (login) return <main className="desk-login">
    <header><button type="button" aria-label={french ? 'Retour' : 'Back'} onClick={() => setLogin(false)}><Logo /></button></header>
    <StaffAuth onSuccess={signIn} onBack={() => setLogin(false)} />
  </main>
  return <main className="desk-login staff-entry">
    <header><Logo /></header>
    <section>
      <div>
        <h1>{french ? 'Espace agent' : 'Staff workspace'}</h1>
        <p>{french ? 'Connectez-vous pour gérer la file d’attente.' : 'Sign in to manage your call queue.'}</p>
      </div>
      <div>
        <button onClick={() => setLogin(true)}>{french ? 'Connexion' : 'Staff login'}</button>
        <ClientSupport />
      </div>
    </section>
  </main>
}

function initials(token: string) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    const name = payload.email.split('@')[0].split(/[._-]+/)
    return name.slice(0, 2).map((part: string) => part[0]).join('').toUpperCase() || 'A'
  } catch {
    return 'A'
  }
}

export function StaffDesk({ token, signOut }: { token: string; signOut: () => void }) {
  const controller = useSession('agent', token)
  const { session, finish, code, setCode, busy, submit, message } = controller
  const [manual, setManual] = useState(Boolean(code))
  const [available, setAvailable] = useState(true)
  const status = available ? (french ? 'Disponible' : 'Available') : (french ? 'Absent' : 'Away')
  return <main className="staff-desk">
    <header>
      <Logo />
      {!session && <button className="desk-switch" disabled={busy} role="switch" aria-checked={available}
        onClick={() => setAvailable(!available)}>{status}<i /></button>}
      <div className="desk-rail">
        <details className="desk-account">
          <summary aria-label={french ? 'Compte' : 'Account'}>{initials(token)}</summary>
          <nav aria-label={french ? 'Accès rapide' : 'Shortcuts'}>
            {(session ? [['video',french ? 'Vidéo' : 'Video'],['documents','Documents'],['desk-notes','Notes']] :
              [['queue',french ? 'Appels' : 'Call queue'],['updates',french ? 'Infos équipe' : 'Staff updates']]).map(([id,label]) =>
              <button key={id} onClick={event => {
                event.currentTarget.closest('details')?.removeAttribute('open')
                const target = document.getElementById(id)
                target?.scrollIntoView({ block: 'center' })
                target?.focus({ preventScroll: true })
              }}>{label}</button>)}
            <button onClick={signOut}>{french ? 'Se déconnecter' : 'Sign out'}</button>
          </nav>
        </details>
        <section className="desk-messages" data-in-call={Boolean(session)}>
          <h2>Messages</h2>
          {!session && !manual && message && <p>{message}</p>}
        </section>
      </div>
    </header>
    {session ? <Suspense fallback={<p className="desk-loading" role="status">{t.connecting}</p>}>
      <Call session={session} role="agent" onFinish={finish} />
    </Suspense> : <div className="desk-grid">
      <section id="queue" tabIndex={-1}>
        <h1 className="desk-queue">
          {french ? 'File d’attente' : 'Call queue'}
        </h1>
        {!available ? <>
          <p>{french ? 'Vous êtes absent' : 'You’re away'}</p>
          <div className="desk-join">
            <h3>{french ? 'Appels en pause' : 'Calls paused'}</h3>
            <p>{french ? 'Passez en mode disponible pour répondre aux appels.' : 'Set your status to available to join a call.'}</p>
            <button onClick={() => setAvailable(true)}>{french ? 'Passer en mode disponible' : 'Set available'}</button>
          </div>
        </> : manual ? <>
          <p>{french ? 'Utilisez un lien d’invitation ou un code' : 'Join with an invitation link or room code'}</p>
          <form className="desk-join" onSubmit={submit}>
            <h3>{t.joinClient}</h3>
            <label>{french ? 'Lien d’invitation ou code' : 'Invitation link or room code'}
              <input required autoCapitalize="none" spellCheck={false} value={code}
                placeholder={french ? 'Collez un lien ou saisissez un code' : 'Paste a link or enter a code'}
                aria-describedby="join-message" aria-invalid={message === t.invalid}
                onChange={event => setCode(event.target.value)} />
            </label>
            <p id="join-message" role="status">{message}</p>
            <button disabled={busy || !code.trim()}>{busy ? t.connecting : french ? 'Rejoindre' : 'Join call'}</button>
          </form>
          <button className="desk-manual" disabled={busy} onClick={() => { setManual(false); setCode('') }}>
            ← {french ? 'File d’attente' : 'Call queue'}
          </button>
        </> : <>
          <CallQueue token={token} disabled={busy} answer={controller.answer} />
          {message && <p className="desk-inline-status" role="status">{message}</p>}
          <button className="desk-manual" disabled={busy} onClick={() => setManual(true)}>
            {french ? 'Rejoindre avec un code' : 'Join by code'}
          </button>
        </>}
      </section>
      <section id="updates" tabIndex={-1}>
        <h2>{french ? 'Infos équipe' : 'Staff updates'}</h2>
        {updates.map(([tag, title, body]) => <article key={tag}>
          <span>{tag}</span><h3>{title}</h3><p>{body}</p>
        </article>)}
      </section>
    </div>}
  </main>
}
