import { lazy } from 'react'
import SharedApp from '../../shared/frontend/App.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))

export default function App() {
  return <SharedApp role="agent" Welcome={Welcome} Call={Call} />
}
