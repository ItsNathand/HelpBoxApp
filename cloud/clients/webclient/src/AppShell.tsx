import { Suspense, useEffect, useRef } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { config } from './config.ts'
import { t } from './labels.ts'
import { withLanguagePrefix } from './language.ts'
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
  const reading = demoClient && session && ['/about', '/terms'].includes(controller.pagePath)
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
        {role === 'client' && (demoClient || !session)
          ? <a href={session ? undefined : withLanguagePrefix('/')} aria-label={session ? undefined : t.backHome}
              onClick={controller.navigate}><img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" /></a>
          : <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" />}
      </div>
      {demoClient && <div className="demo-info">
        <a href={withLanguagePrefix('/about')} onClick={controller.navigate} rel="noreferrer">{t.about}</a>
        <a href={withLanguagePrefix('/terms')} onClick={controller.navigate} rel="noreferrer">{t.terms}</a>
      </div>}
      {role === 'agent' && onSignOut && !session && <button className="text-button" type="button" onClick={onSignOut}>
        {document.documentElement.lang === 'fr' ? 'Se déconnecter' : 'Sign out'}
      </button>}
    </header>
    <div key={session ? 'call' : `${role}-${controller.mode}`} className={`app-screen ${session ? 'screen-call' : `screen-${controller.mode}`}`}>
      {reading && <Welcome controller={controller} />}
      {session
        ? <Suspense fallback={connecting}>
            <Call session={session} role={role} onFinish={finish} onTokenRefresh={controller.refreshToken} onAgentConnected={controller.returnToCall} />
          </Suspense>
        : demoClient && (controller.busy || (controller.mode === 'join' && !controller.message))
          ? connecting
          : <Welcome controller={controller} />}
    </div>
    {session && <dialog ref={leaveDialog} className="call-leave-dialog"
      aria-labelledby="leave-call-title"
      onCancel={event => { event.preventDefault(); controller.stayOnCall() }}>
      <h2 id="leave-call-title">{t.leaveCallPrompt}</h2>
      <div className="call-leave-actions">
        <button type="button" className="call-leave-cancel" onClick={controller.cancelCall}>{t.leave}</button>
        <button type="button" className="call-leave-stay" autoFocus onClick={controller.stayOnCall}>{t.stayOnCall}</button>
      </div>
    </dialog>}
  </main>
}
