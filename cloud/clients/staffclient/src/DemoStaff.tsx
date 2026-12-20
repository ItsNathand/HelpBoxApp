import { lazy, Suspense, useState } from 'react'
import { useSession } from '../../webclient/src/use-session.ts'
import { t } from '../../webclient/src/labels.ts'
import CallQueue from './CallQueue.tsx'
import '../../../shared/demo/staff.css'

const Call = lazy(() => import('./Call.tsx'))
const french = navigator.language.startsWith('fr')
function Logo() {
  return <span className="desk-logo">Demo<img src="/assets/helpbox-logo.png" alt="HelpBox" /></span>
}

export function StaffDesk({ token, signOut }: { token: string; signOut: () => void }) {
  const controller = useSession('agent', token)
  const { session, finish, code, setCode, busy, submit, message } = controller
  const [manual, setManual] = useState(Boolean(code))
  const [available, setAvailable] = useState(true)
  const status = available ? (french ? 'Disponible' : 'Available') : (french ? 'Absent' : 'Away')
  return <main className="staff-desk">
    <header>
      {session ? <Logo /> : <button title={french ? 'Se déconnecter' : 'Sign out'}
        onClick={() => { if (window.confirm(french ? 'Se déconnecter ?' : 'Sign out?')) signOut() }}>
        <Logo />
      </button>}
    </header>
    {session ? <Suspense fallback={<p className="desk-loading" role="status">{t.connecting}</p>}>
      <Call session={session} role="agent" onFinish={finish} />
    </Suspense> : <div className="desk-grid">
      <section id="queue" tabIndex={-1}>
        <div className="queue-heading">
          <h1>{french ? 'Répondre aux appels' : 'Answer calls'}</h1>
          <button className="desk-switch" disabled={busy} role="switch" aria-checked={available}
            onClick={() => setAvailable(!available)}>{status}<i /></button>
        </div>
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
          <button className="desk-manual join-by-code" disabled={busy} onClick={() => setManual(true)}>
            {french ? 'Rejoindre avec un code' : 'Join by code'}
          </button>
        </>}
      </section>
    </div>}
  </main>
}
