import { useCallback, useEffect, useState } from 'react'
import { t } from '../../shared/src/labels.ts'
import { readEmailLink, staffSession } from '../../shared/src/supabase-auth.ts'
import StaffAuth from './Auth.tsx'
import ChoosePassword from './ChoosePassword.tsx'
import { startLoginGrace } from './login-grace.ts'
import StaffDesk from './StaffDesk.tsx'
import StaffEntry from './StaffEntry.tsx'

const emailLink = readEmailLink(location.hash)
// Never leave a sign-in token in the address or the browser history.
if (emailLink) history.replaceState(null, '', '/')

export default function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [link, setLink] = useState(emailLink)
  const expired = useCallback(() => setSignedIn(false), [])
  useEffect(() => {
    let active = true
    void staffSession('GET').catch(() => false).then(valid => {
      if (active) setSignedIn(valid)
    })
    return () => { active = false }
  }, [])

  function loggedIn() {
    startLoginGrace()
    setSignedIn(true)
  }

  async function signOut() {
    if (!await staffSession('DELETE').catch(() => false)) return false
    setSignedIn(false)
    return true
  }

  if (link) return <ChoosePassword link={link} cancel={() => setLink(undefined)} done={() => { setLink(undefined); loggedIn() }} />
  if (signedIn === null) return <main className="staff-auth-page" aria-busy="true"><p role="status">{t.staffCheckingSession}</p></main>
  if (signedIn) return <StaffDesk signOut={signOut} expired={expired} />
  return <StaffEntry renderLogin={onBack => <StaffAuth onSuccess={loggedIn} onBack={onBack} />} />
}
