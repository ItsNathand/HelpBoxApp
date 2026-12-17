import { config } from '../../webclient/src/config.ts'
import { t } from '../../webclient/src/labels.ts'
import StaffEntry from '../../webclient/src/StaffEntry.tsx'
import { StaffDesk } from './DemoStaff.tsx'
import { lazy, useEffect, useState } from 'react'
import SharedApp from '../../webclient/src/AppShell.tsx'
import { endStaffSession, isValidSession } from '../../webclient/src/supabase-auth.ts'
import StaffAuth, { localTestAccessToken } from './Auth.tsx'
import Welcome from './Welcome.tsx'

const Call = lazy(() => import('./Call.tsx'))
const sessionKey = 'helpbox.staff.access-token'

export default function App() {
  const [accessToken, setAccessToken] = useState<string | null>(() => sessionStorage.getItem(sessionKey))
  const [checking, setChecking] = useState(() => {
    const savedToken = sessionStorage.getItem(sessionKey)
    return Boolean(savedToken && !(import.meta.env.DEV && savedToken === localTestAccessToken))
  })

  useEffect(() => {
    if (!checking || !accessToken || (import.meta.env.DEV && accessToken === localTestAccessToken)) return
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
  }, [accessToken, checking])

  function signIn(token: string) {
    sessionStorage.setItem(sessionKey, token)
    setAccessToken(token)
  }

  function signOut() {
    if (accessToken && accessToken !== localTestAccessToken) endStaffSession(accessToken)
    sessionStorage.removeItem(sessionKey)
    setAccessToken(null)
  }

  if (checking) return <main className="staff-auth-page" aria-busy="true"><p role="status">{t.staffCheckingSession}</p></main>
  if (config.demoStaff && accessToken) return <StaffDesk token={accessToken} signOut={signOut} />
  if (!accessToken) return <StaffEntry renderLogin={onBack => <StaffAuth onSuccess={signIn} onBack={onBack} />} />
  return <SharedApp role="agent" Welcome={Welcome} Call={Call} accessToken={accessToken} onSignOut={signOut} />
}
