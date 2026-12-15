import { lazy, Suspense, useState } from 'react'
import type { FormEvent } from 'react'
import Phone from './Phone'
import { t } from './labels'
import { callUrl, roomFromUrl } from './callUrl'
const Call = lazy(() => import('./Call'))
export interface Session { server_url: string; participant_token: string; room_name: string }
const invitedRoom = roomFromUrl(new URL(location.href))

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'start' | 'join'>(invitedRoom ? 'join' : 'start')
  const [code, setCode] = useState(invitedRoom)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/token', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'join' ? { room_name: code.trim() } : {}),
      })
      if (!response.ok) {
        setMessage(response.status === 400 ? t.invalid : t.failed)
        return
      }
      const result = await response.json()
      if (!result.room_name || !result.server_url || !result.participant_token) throw new Error()
      history.replaceState(null, '', callUrl(result.room_name))
      setSession(result)
    } catch { setMessage(t.failed) }
    finally { setBusy(false) }
  }

  return <main className={session ? 'app app-in-call' : 'app'}>
    <header className="app-header"><span className="brand">HelpBox<span className="brand-mark" aria-hidden="true" /></span></header>
    {session ? <Suspense fallback={<p className="feedback" role="status">{t.connecting}</p>}>
      <Call session={session} onFinish={(status) => {
        setSession(null)
        setCode(status === t.failed ? session.room_name : '')
        setMode(status === t.failed ? 'join' : 'start')
        setMessage(status)
        history.replaceState(null, '', '/')
      }} />
    </Suspense> : <form className="welcome" onSubmit={submit}>
      <section className="welcome-heading">
        <p className="eyebrow">{t.videoHelp}</p>
        <h1>{mode === 'join' ? t.joinTitle : t.helpTitle}</h1>
        <p className="intro">{mode === 'join' ? t.joinIntro : t.helpIntro}</p>
      </section>
      <div className="welcome-actions">
        {mode === 'join' && <label className="field-label">{t.room}
          <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
            autoFocus value={code} onChange={(event) => setCode(event.target.value)} />
        </label>}
        <p className="feedback" role="status">{message}</p>
        <button className="call-action" disabled={busy}>
          <span className="call-action-art"><Phone /></span>
          <span className="call-action-copy"><span className="call-action-title">{busy ? t.connecting : mode === 'join' ? t.join : t.start}</span>
            <span className="call-action-note">{t.mediaChoice}</span></span>
          <span className="action-arrow" aria-hidden="true">↗</span>
        </button>
        <button type="button" className="text-button" disabled={busy} onClick={() => {
          setMode(mode === 'start' ? 'join' : 'start')
          if (mode === 'join') history.replaceState(null, '', '/')
          setMessage('')
        }}>{mode === 'start' ? t.joinExisting : t.startInstead}</button>
      </div>
    </form>}
  </main>
}
