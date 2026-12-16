import { Suspense } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { config } from './config.ts'
import { t } from './labels.ts'
import { useSession } from './use-session.ts'
import type { SessionController } from './use-session.ts'
import type { CallRole } from '../protocol/rooms.ts'
import type { CallProps } from './call/CallRoom.tsx'

interface AppProps {
  role: CallRole
  Welcome: ComponentType<{ controller: SessionController }>
  Call: LazyExoticComponent<ComponentType<CallProps>>
}

export default function App({ role, Welcome, Call }: AppProps) {
  const controller = useSession(role)
  const { session, finish } = controller
  return <main className={`app ${role === 'agent' ? 'app-agent' : ''} ${session ? 'app-in-call' : ''}`}>
    <header className="app-header">
      <div className="brand-lockup">
        {config.logo && <>
          <img className="integration-logo" src={config.logo.src} alt={config.logo.alt} />
          <span className="brand-divider" aria-hidden="true" />
        </>}
        <span className="brand">{config.brand}</span>
      </div>
    </header>
    {session
      ? <Suspense fallback={<p className="feedback" role="status">{t.connecting}</p>}>
          <Call session={session} role={role} onFinish={finish} />
        </Suspense>
      : <Welcome controller={controller} />}
  </main>
}
