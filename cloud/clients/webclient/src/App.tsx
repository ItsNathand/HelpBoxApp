import { lazy, Suspense, useEffect, useRef } from 'react'
import { config } from '../../shared/src/config.ts'
import { t } from '../../shared/src/labels.ts'
import { withLanguagePrefix } from '../../shared/src/language.ts'
import { readerPages, useSession } from '../../shared/src/use-session.ts'
import type { SessionController } from '../../shared/src/use-session.ts'
import { readScreen, stopReading } from './accessibility.ts'
import AccessibilityPage from './AccessibilityPage.tsx'
import HelpCenter from './HelpCenter.tsx'
import InfoPage from './InfoPage.tsx'
import { refined } from './refined-copy.ts'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))

function Page({ controller }: { controller: SessionController }) {
  const { pagePath, navigate } = controller
  if (pagePath === '/help') return <HelpCenter controller={controller} />
  if (pagePath === '/terms') return <InfoPage navigate={navigate} session={controller.session} />
  if (pagePath === '/accessibility') return <AccessibilityPage controller={controller} />
  return <Welcome controller={controller} />
}

export default function App() {
  const controller = useSession('client')
  const { session, pagePath, mode, message, leavePrompt } = controller
  const inCall = Boolean(session)
  const leaveDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (leavePrompt) leaveDialog.current?.showModal()
    else if (leaveDialog.current?.open) leaveDialog.current.close()
  }, [leavePrompt])
  useEffect(() => {
    // Wait for the page transition to finish.
    const timer = window.setTimeout(readScreen, 400)
    return () => { window.clearTimeout(timer); stopReading() }
  }, [pagePath, mode, message, inCall])

  const connecting = <p className="demo-connecting" role="status">{t.connecting}</p>
  return <main className={`app app-refined ${session ? 'app-in-call' : ''}`}>
    <header className="app-header">
      <div className="brand-lockup">
        {config.logo ? <img className="integration-logo" src={config.logo.src} alt={config.logo.alt} />
          : <span className="brand">{config.brand}</span>}
        <span className="brand-divider" aria-hidden="true" />
        <a href={withLanguagePrefix('/')} aria-label={t.backHome} onClick={controller.goHome}>
          <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" /></a>
      </div>
      <div className="demo-info">
        <a href={withLanguagePrefix('/accessibility')} onClick={controller.navigate} rel="noreferrer">{refined.accessibility}</a>
        <a href={withLanguagePrefix('/terms')} onClick={controller.navigate} rel="noreferrer">{t.terms}</a>
      </div>
    </header>
    <div key={session ? 'call' : mode} className={`app-screen ${session ? 'screen-call' : `screen-${mode}`}`}>
      {session && readerPages.includes(pagePath) && <Page controller={controller} />}
      {session
        ? <Suspense fallback={connecting}>
            <Call session={session} role="client" onFinish={controller.finish} onTokenRefresh={controller.refreshToken}
              onAgentConnected={controller.returnToCall} onRequestEnd={controller.requestEnd} />
          </Suspense>
        : controller.busy || (mode === 'join' && !message) ? connecting : <Page controller={controller} />}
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
