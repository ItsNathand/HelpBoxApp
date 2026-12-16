import { Suspense } from 'react'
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
  return <main className={`app ${role === 'agent' ? 'app-agent' : ''} ${session ? 'app-in-call' : ''}`}>
    <header className="app-header">
      <div className="brand-lockup">
        {config.logo && <>
          <img className="integration-logo" src={config.logo.src} alt={config.logo.alt} />
          <span className="brand-divider" aria-hidden="true" />
        </>}
        {config.showBrandName && <>
          {role === 'client' && !session && controller.message !== t.ended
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
        ? <Suspense fallback={<p className="feedback" role="status">{t.connecting}</p>}>
            <Call session={session} role={role} onFinish={finish} />
          </Suspense>
        : <Welcome controller={controller} />}
    </div>
  </main>
}
