import { lazy } from 'react'
import SharedApp from './AppShell.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))

export default function App() {
  return <SharedApp role="client" Welcome={Welcome} Call={Call} />
}
