import { lazy, useEffect, useState } from 'react'
import SharedApp from '../../client/src/AppShell.tsx'
import { isValidSession } from '../../client/src/supabase-auth.ts'
import StaffAuth from './Auth.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))
const sessionKey = 'helpbox.staff.access-token'

export default function App() {
  const [accessToken, setAccessToken] = useState<string | null>(() => sessionStorage.getItem(sessionKey))
  const [checking, setChecking] = useState(() => Boolean(sessionStorage.getItem(sessionKey)))

  useEffect(() => {
    if (!accessToken) return
    let active = true
    void isValidSession(accessToken).then((valid) => {
      if (!active) return
      if (!valid) {
        sessionStorage.removeItem(sessionKey)
        setAccessToken(null)
      }
      setChecking(false)
    })
    return () => { active = false }
  }, [accessToken])

  function signIn(token: string) {
    sessionStorage.setItem(sessionKey, token)
    setAccessToken(token)
  }

  function signOut() {
    sessionStorage.removeItem(sessionKey)
    setAccessToken(null)
  }

  if (checking) return <main className="staff-auth-page" aria-busy="true"><p role="status">{navigator.language.startsWith('fr') ? 'Vérification de la session…' : 'Checking your session…'}</p></main>
  if (!accessToken) return <StaffAuth onSuccess={signIn} />
  return <SharedApp role="agent" Welcome={Welcome} Call={Call} accessToken={accessToken} onSignOut={signOut} />
}
