import { lazy, Suspense, useState } from 'react'
import type { FormEvent } from 'react'
import { t } from './labels'
const Call = lazy(() => import('./Call'))
export interface Session { server_url: string; participant_token: string; room_name: string }

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const password = String(new FormData(form).get('password') ?? '')
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/token', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', 'X-Test-Password': password },
        body: JSON.stringify(code.trim() ? { room_name: code.trim() } : {}),
      })
      if (!response.ok) {
        setMessage(response.status === 401 ? t.denied : response.status === 400 ? t.invalid : t.failed)
        return
      }
      const result = await response.json()
      if (!result.room_name || !result.server_url || !result.participant_token) throw new Error()
      setSession(result)
    } catch { setMessage(t.failed) }
    finally { setBusy(false) }
  }

  return <main>
    <h1>HelpBox</h1>
    {session ? <Suspense fallback={<p role="status">{t.connecting}</p>}>
      <Call session={session} onFinish={(status) => {
        setSession(null)
        setCode(status === t.failed ? session.room_name : '')
        setMessage(status)
      }} />
    </Suspense> : <>
      <form onSubmit={submit}>
        <label>{t.password}<input type="password" autoComplete="current-password" name="password" required /></label>
        <label>{t.room} ({t.optional})<input autoCapitalize="none" spellCheck={false} autoComplete="off"
          value={code} onChange={(event) => setCode(event.target.value)} /></label>
        <button disabled={busy}>{busy ? t.connecting : code.trim() ? t.join : t.start}</button>
      </form>
      <p role="status">{message}</p>
    </>}
  </main>
}
