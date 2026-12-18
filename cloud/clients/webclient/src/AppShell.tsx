import { Suspense, useEffect, useRef } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { config } from './config.ts'
import { t } from './labels.ts'
import { useSession } from './use-session.ts'
import type { SessionController } from './use-session.ts'
import type { CallRole } from './rooms.ts'
import type { CallProps } from './call/CallRoom.tsx'

interface AppProps {
  role: CallRole
  Welcome: ComponentType<{ controller: SessionController }>
  Call: LazyExoticComponent<ComponentType<CallProps>>
  accessToken?: string
  onSignOut?: () => void
}

export default function App({ role, Welcome, Call, accessToken, onSignOut }: AppProps) {
  const controller = useSession(role, accessToken)
  const { session, finish } = controller
  const leaveDialog = useRef<HTMLDialogElement>(null)
  const demoClient = config.demoClient && role === 'client'
  const connecting = <p className={demoClient ? 'demo-connecting' : 'feedback'} role="status">{t.connecting}</p>
  useEffect(() => {
    if (controller.leavePrompt) leaveDialog.current?.showModal()
    else if (leaveDialog.current?.open) leaveDialog.current.close()
  }, [controller.leavePrompt])
  return <main className={`app ${role === 'agent' ? 'app-agent' : ''} ${session ? 'app-in-call' : ''}`}>
    <header className="app-header">
      <div className="brand-lockup">
        {config.logo && <>
          <img className="integration-logo" src={config.logo.src} alt={config.logo.alt} />
          <span className="brand-divider" aria-hidden="true" />
        </>}
        {config.showBrandName && <>
          {role === 'client' && !demoClient && !session && controller.message !== t.ended
            ? <button className="brand brand-action" type="button" onClick={controller.toggleMode}
                aria-label={controller.mode === 'join' ? t.startInstead : t.joinExisting}
                title={controller.mode === 'join' ? t.startInstead : t.joinExisting}>{config.brand}</button>
            : <span className="brand">{config.brand}</span>}
          <span className="brand-divider" aria-hidden="true" />
        </>}
        {role === 'client' && !session
          ? <a href="/" aria-label={t.backHome}><img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" /></a>
          : <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" />}
      </div>
      {role === 'agent' && onSignOut && !session && <button className="text-button" type="button" onClick={onSignOut}>
        {document.documentElement.lang === 'fr' ? 'Se déconnecter' : 'Sign out'}
      </button>}
    </header>
    <div key={session ? 'call' : `${role}-${controller.mode}`} className={`app-screen ${session ? 'screen-call' : `screen-${controller.mode}`}`}>
      {session
        ? <Suspense fallback={connecting}>
            <Call session={session} role={role} onFinish={finish} />
          </Suspense>
        : demoClient && controller.busy ? connecting : <Welcome controller={controller} />}
    </div>
    {session && <dialog ref={leaveDialog} className="call-leave-dialog"
      aria-labelledby="leave-call-title"
      aria-describedby="leave-call-description"
      onCancel={event => { event.preventDefault(); controller.stayOnCall() }}>
      <span className="call-leave-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M4 13.5 5.2 11a2 2 0 0 1 2.1-1.2l2.2.4a2 2 0 0 1 1.6 1.5l.3 1.1a9.4 9.4 0 0 0 2.9 0l.3-1.1a2 2 0 0 1 1.6-1.5l2.2-.4A2 2 0 0 1 20.5 11l1.2 2.5a2 2 0 0 1-.8 2.5l-2.1 1.3a2 2 0 0 1-2.5-.3l-1.1-1.1a11 11 0 0 1-5.4 0L8.7 17a2 2 0 0 1-2.5.3L4.1 16a2 2 0 0 1-.8-2.5Z" /></svg>
      </span>
      <div className="call-leave-copy">
        <p className="call-leave-eyebrow">{t.leaveCallEyebrow}</p>
        <h2 id="leave-call-title">{t.leaveCallPrompt}</h2>
        <p id="leave-call-description">{t.leaveCallDescription}</p>
      </div>
      <div className="call-leave-actions">
        <button type="button" className="call-leave-stay" autoFocus onClick={controller.stayOnCall}>{t.stayOnCall}</button>
        <button type="button" className="call-leave-cancel" onClick={controller.cancelCall}>{t.cancelCall}</button>
      </div>
    </dialog>}
  </main>
}
