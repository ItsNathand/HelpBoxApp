import { lazy } from 'react'
import { config } from './config.ts'
import SharedApp from './AppShell.tsx'
import type { SessionController } from './use-session.ts'
import HelpCenter from './HelpCenter.tsx'
import AccessibilityPage from './AccessibilityPage.tsx'
import InfoPage from './InfoPage.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))

function ClientPage({ controller }: { controller: SessionController }) {
  const { pagePath, navigate } = controller
  if (pagePath === '/help') return <HelpCenter controller={controller} />
  if (pagePath === '/terms' || (!config.refined && pagePath === '/about')) return <InfoPage path={pagePath} navigate={navigate} session={controller.session} />
  if (config.refined && pagePath === '/accessibility') return <AccessibilityPage controller={controller} />
  return <Welcome controller={controller} />
}

export default function App() {
  return <SharedApp role="client" Welcome={ClientPage} Call={Call} />
}
