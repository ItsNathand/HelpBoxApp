import { config, localizedUrl } from '../../frontend/config'
import { lazy, Suspense, useState } from 'react'
import type { FormEvent } from 'react'
import Phone from './Phone'
import Agent from './Agent'
import type { CallRole } from './callUrl'
import { t } from './labels'
import { callUrl, roomFromUrl, roomFromInput } from './callUrl'
const Call = lazy(() => import('./Call'))
export interface Session { server_url: string; participant_token: string; room_name: string }
const invitedRoom = roomFromUrl(new URL(location.href))
const generalAssistanceUrl = config.assistanceUrl ? localizedUrl(config.assistanceUrl) : undefined

export default function App({ role }: { role: CallRole }) {
  const isAgent = role === 'agent'
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'start' | 'join'>(isAgent || invitedRoom ? 'join' : 'start')
  const [code, setCode] = useState(invitedRoom)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const room = roomFromInput(code)
    if ((isAgent || mode === 'join') && !room) {
      setMessage(t.invalid)
      return
    }
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/token', {
        method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isAgent || mode === 'join' ? { room_name: room } : {}),
          participant_name: isAgent ? t.agentName : t.clientName,
        }),
      })
      if (!response.ok) {
        setMessage(response.status === 400 ? t.invalid : t.failed)
        return
      }
      const result = await response.json()
      if (!result.room_name || !result.server_url || !result.participant_token) throw new Error()
      history.replaceState(null, '', callUrl(result.room_name, role).pathname)
      setSession(result)
    } catch { setMessage(t.failed) }
    finally { setBusy(false) }
  }

  return <main className={`app ${isAgent ? 'app-agent' : ''} ${session ? 'app-in-call' : ''}`}>
    <header className="app-header"><div className="brand-lockup"><>{config.logo && <><img className="integration-logo" src={config.logo.src} alt={config.logo.alt} /><span className="brand-divider" aria-hidden="true" /></>}<span className="brand">{config.brand}</span></></div></header>
    {session ? <Suspense fallback={<p className="feedback" role="status">{t.connecting}</p>}>
      <Call session={session} role={role} onFinish={(status) => {
        setSession(null)
        setCode(status === t.failed ? session.room_name : '')
        setMode(isAgent || status === t.failed ? 'join' : 'start')
        setMessage(status)
        history.replaceState(null, '', '/')
      }} />
    </Suspense> : isAgent ? <Agent code={code} busy={busy} message={message} onCodeChange={setCode} onSubmit={submit} /> : <form className={mode === 'start' ? 'welcome welcome-home' : 'welcome'} onSubmit={submit}>
      <section className="welcome-heading">
        <p className="eyebrow">{mode === 'start' ? t.homeEyebrow : t.videoHelp}</p>
        <h1>{mode === 'join' ? t.joinTitle : t.helpTitle}</h1>
        <p className="intro">{mode === 'join' ? t.joinIntro : t.helpIntro}</p>
      </section>
      <div className="welcome-actions">
        {mode === 'join' && <label className="field-label">{t.callInput}
          <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
            autoFocus value={code} onChange={(event) => setCode(event.target.value)} />
        </label>}
        <p className="feedback" role="status">{message}</p>
        {mode === 'start' && generalAssistanceUrl && <a className="assistance-action" href={generalAssistanceUrl}>
          <span className="assistance-icon" aria-hidden="true">?</span>
          <span className="assistance-copy"><span className="assistance-title">{t.generalAssistance}</span><span className="assistance-note">{t.generalAssistanceNote}</span></span>
          <span className="assistance-arrow" aria-hidden="true">↗</span>
        </a>}
        {mode === 'join' && <button className="call-action" disabled={busy}>
          <span className="call-action-art"><Phone /></span>
          <span className="call-action-copy"><span className="call-action-title">{busy ? t.connecting : t.join}</span>
            <span className="call-action-note">{t.mediaChoice}</span></span>
          <span className="action-arrow" aria-hidden="true">↗</span>
        </button>}
      </div>
      {mode === 'start' && <button className="call-action home-call-action" disabled={busy}>
        <img className="home-handset" src="/assets/phone-handset.svg" width="48" height="48" alt="" />
        <span className="call-action-title">{busy ? t.connecting : t.callAgent}</span>
      </button>}
      {!config.assistanceUrl && <button type="button" className="text-button" disabled={busy} onClick={() => {
        setMode(mode === 'start' ? 'join' : 'start')
        if (mode === 'join') history.replaceState(null, '', '/')
        setMessage('')
      }}>{mode === 'start' ? t.joinExisting : t.startInstead}</button>}
    </form>}
  </main>
}
