import { config } from '../../webclient/src/config.ts'
import { t } from '../../webclient/src/labels.ts'
import StaffEntry from '../../webclient/src/StaffEntry.tsx'
import { StaffDesk } from './DemoStaff.tsx'
import { lazy, useCallback, useEffect, useState } from 'react'
import SharedApp from '../../webclient/src/AppShell.tsx'
import { demoSession, endStaffSession, isValidSession, readEmailLink } from '../../webclient/src/supabase-auth.ts'
import StaffAuth from './Auth.tsx'
import ChoosePassword from './ChoosePassword.tsx'
import Welcome from './Welcome.tsx'
import { startLoginGrace } from './login-grace.ts'

const Call = lazy(() => import('./Call.tsx'))
const sessionKey = 'helpbox.staff.access-token'
const emailLink = config.demoStaff ? readEmailLink(location.hash) : undefined
// Never leave a sign-in token in the address or the browser history.
if (emailLink) history.replaceState(null, '', '/')

function Checking() {
  return <main className="staff-auth-page" aria-busy="true"><p role="status">{t.staffCheckingSession}</p></main>
}

function DemoApp() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [link, setLink] = useState(emailLink)
  const expired = useCallback(() => setSignedIn(false), [])
  useEffect(() => {
    sessionStorage.removeItem(sessionKey)
    let active = true
    void demoSession('GET').catch(() => false).then(valid => {
      if (active) setSignedIn(valid)
    })
    return () => { active = false }
  }, [])

  function loggedIn() {
    startLoginGrace()
    setSignedIn(true)
  }

  async function signOut() {
    if (!await demoSession('DELETE').catch(() => false)) return false
    setSignedIn(false)
    return true
  }

  if (link) return <ChoosePassword link={link} cancel={() => setLink(undefined)} done={() => { setLink(undefined); loggedIn() }} />
  if (signedIn === null) return <Checking />
  if (signedIn) return <StaffDesk signOut={signOut} expired={expired} />
  return <StaffEntry renderLogin={onBack => <StaffAuth onSuccess={loggedIn} onBack={onBack} />} />
}

export default function App() {
  return config.demoStaff ? <DemoApp /> : <SharedStaffApp />
}

function SharedStaffApp() {
  const [accessToken, setAccessToken] = useState<string | null>(() => sessionStorage.getItem(sessionKey))
  const [checking, setChecking] = useState(Boolean(accessToken))

  useEffect(() => {
    if (!checking || !accessToken) return
    let active = true
    void isValidSession(accessToken).then(valid => {
      if (!active) return
      if (!valid) {
        sessionStorage.removeItem(sessionKey)
        setAccessToken(null)
      }
      setChecking(false)
    })
    return () => { active = false }
  }, [accessToken, checking])

  function signIn(token?: string) {
    if (!token) return
    sessionStorage.setItem(sessionKey, token)
    setAccessToken(token)
  }

  function signOut() {
    if (accessToken) endStaffSession(accessToken)
    sessionStorage.removeItem(sessionKey)
    setAccessToken(null)
  }

  if (checking) return <Checking />
  if (!accessToken) return <StaffEntry renderLogin={onBack => <StaffAuth onSuccess={signIn} onBack={onBack} />} />
  return <SharedApp role="agent" Welcome={Welcome} Call={Call} accessToken={accessToken} onSignOut={signOut} />
}
