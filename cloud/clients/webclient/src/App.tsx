import { lazy } from 'react'
import SharedApp from '../../shared/src/AppShell.tsx'
import type { SessionController } from '../../shared/src/use-session.ts'
import HelpCenter from './HelpCenter.tsx'
import AccessibilityPage from './AccessibilityPage.tsx'
import InfoPage from './InfoPage.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))

function ClientPage({ controller }: { controller: SessionController }) {
  const { pagePath, navigate } = controller
  if (pagePath === '/help') return <HelpCenter controller={controller} />
  if (pagePath === '/terms') return <InfoPage navigate={navigate} session={controller.session} />
  if (pagePath === '/accessibility') return <AccessibilityPage controller={controller} />
  return <Welcome controller={controller} />
}

export default function App() {
  return <SharedApp role="client" Welcome={ClientPage} Call={Call} />
}
