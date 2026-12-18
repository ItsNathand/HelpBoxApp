import { useEffect } from 'react'
import { config, localizedUrl } from './config.ts'
import Phone from './Phone.tsx'
import { t } from './labels.ts'
import type { SessionController } from './use-session.ts'

export default function Welcome({ controller }: { controller: SessionController }) {
  const { mode, code, busy, message, setCode, submit, toggleMode } = controller
  const manualJoin = mode === 'join' && !config.demoClient
  const generalAssistanceUrl = config.assistanceUrl ? localizedUrl(config.assistanceUrl) : undefined
  useEffect(() => {
    if (message !== t.ended) return
    const timer = window.setTimeout(() => window.location.replace('/'), 30_000)
    return () => window.clearTimeout(timer)
  }, [message])
  if (message === t.ended) return <section className="welcome call-ended">
    <div className="welcome-heading" role="status">
      <svg className="complete-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M7.5 12l3 3 6-6" />
      </svg>
      <h1>{t.callEndedTitle}</h1>
      <p className="intro">{t.callEndedNote}</p>
    </div>
  </section>
  return <form className={manualJoin ? 'welcome' : 'welcome welcome-home'} onSubmit={submit}>
      <section className="welcome-heading">
        <p className="eyebrow">{mode === 'start' ? t.homeEyebrow : t.videoHelp}</p>
        <h1>{mode === 'join' ? t.joinTitle : t.helpTitle}</h1>
        <p className="intro">{mode === 'join' ? t.joinIntro : t.helpIntro}</p>
      </section>
      <div className="welcome-actions">
        {manualJoin && <label className="field-label">{t.callInput}
          <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
            autoFocus value={code} onChange={(event) => setCode(event.target.value)} />
        </label>}
        <p className="feedback" role="status">{message}</p>
        {mode === 'start' && generalAssistanceUrl && <a className="assistance-action" href={generalAssistanceUrl}>
          <span className="assistance-icon" aria-hidden="true">?</span>
          <span className="assistance-copy"><span className="assistance-title">{t.generalAssistance}</span><span className="assistance-note">{t.generalAssistanceNote}</span></span>
          <span className="assistance-arrow" aria-hidden="true">↗</span>
        </a>}
        {manualJoin && <button className="call-action" disabled={busy}>
          <span className="call-action-art"><Phone /></span>
          <span className="call-action-copy"><span className="call-action-title">{busy ? t.connecting : t.join}</span>
            <span className="call-action-note">{t.mediaChoice}</span></span>
          <span className="action-arrow" aria-hidden="true">↗</span>
        </button>}
      </div>
      {!manualJoin && <button className="call-action home-call-action" disabled={busy}>
        <img className="home-handset" src="/assets/phone-handset.svg" width="48" height="48" alt="" />
        <span className="call-action-title">{busy ? t.connecting : mode === 'join' ? t.join : t.callAgent}</span>
      </button>}
      {(mode === 'join' || !config.assistanceUrl) && <button type="button" className="text-button" disabled={busy} onClick={toggleMode}>{mode === 'start' ? t.joinExisting : t.startInstead}</button>}
    </form>
}
