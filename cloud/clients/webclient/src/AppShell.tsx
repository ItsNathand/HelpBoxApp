import { Suspense, useEffect, useRef } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { config } from './config.ts'
import Icon from './Icon.tsx'
import { readScreen, stopReading } from './accessibility.ts'
import { refined } from './refined-copy.ts'
import { t } from './labels.ts'
import { withLanguagePrefix } from './language.ts'
import { readerPages, useSession } from './use-session.ts'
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
  const reading = demoClient && session && readerPages.includes(controller.pagePath)
  const connecting = <p className={demoClient ? 'demo-connecting' : 'feedback'} role="status">{t.connecting}</p>
  useEffect(() => {
    if (controller.leavePrompt) leaveDialog.current?.showModal()
    else if (leaveDialog.current?.open) leaveDialog.current.close()
  }, [controller.leavePrompt])
  const { pagePath, mode, message } = controller
  const inCall = Boolean(session)
  useEffect(() => {
    if (!config.refined || role !== 'client') return
    // Wait for the page transition to finish.
    const timer = window.setTimeout(readScreen, 400)
    return () => { window.clearTimeout(timer); stopReading() }
  }, [role, pagePath, mode, message, inCall])
  return <main className={`app ${config.refined && role === 'client' ? 'app-refined' : ''} ${role === 'agent' ? 'app-agent' : ''} ${session ? 'app-in-call' : ''}`}>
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
        <a href={withLanguagePrefix('/')} aria-label={t.backHome} onClick={controller.goHome}>
          <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" /></a>
      </div>
      {demoClient && <div className="demo-info">
        <a href={withLanguagePrefix('/about')} onClick={controller.navigate} rel="noreferrer">{t.about}</a>
        <a href={withLanguagePrefix('/terms')} onClick={controller.navigate} rel="noreferrer">{t.terms}</a>
      </div>}
      {demoClient && config.refined && <a className="accessibility-link" href={withLanguagePrefix('/accessibility')}
        aria-label={refined.accessibility} title={refined.accessibility} onClick={controller.navigate}><Icon name="Accessibility settings" /></a>}
      {role === 'agent' && onSignOut && !session && <button className="text-button" type="button" onClick={onSignOut}>
        {document.documentElement.lang === 'fr' ? 'Se déconnecter' : 'Sign out'}
      </button>}
    </header>
    <div key={session ? 'call' : `${role}-${controller.mode}`} className={`app-screen ${session ? 'screen-call' : `screen-${controller.mode}`}`}>
      {reading && <Welcome controller={controller} />}
      {session
        ? <Suspense fallback={connecting}>
            <Call session={session} role={role} onFinish={finish} onTokenRefresh={controller.refreshToken} onAgentConnected={controller.returnToCall}
              onRequestEnd={config.refined && demoClient ? controller.requestEnd : undefined} />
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
