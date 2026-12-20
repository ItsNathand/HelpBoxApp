import Icon from './Icon.tsx'
import { useEffect, useRef } from 'react'
import { config, localizedUrl } from './config.ts'
import Phone from './Phone.tsx'
import { t } from './labels.ts'
import type { SessionController } from './use-session.ts'

export default function Welcome({ controller }: { controller: SessionController }) {
  const { completionMs, mode, code, busy, message, setCode, submit, toggleMode } = controller
  const generalAssistanceUrl = config.assistanceUrl ? localizedUrl(config.assistanceUrl) : undefined
  useEffect(() => {
    if (message !== t.ended) return
    const timer = window.setTimeout(() => window.location.replace('/'), completionMs)
    return () => window.clearTimeout(timer)
  }, [message, completionMs])
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (!config.demoClient || mode !== 'start') return
    // Only resume a recent, explicit click on the expired-call page.
    try {
      const until = Number(sessionStorage.getItem('helpbox:new-call'))
      sessionStorage.removeItem('helpbox:new-call')
      if (until > Date.now()) form.current?.requestSubmit()
    } catch { /* Storage is optional. The regular start button still works. */ }
  }, [mode])
  const assistance = generalAssistanceUrl && <a className="assistance-action" href={generalAssistanceUrl}>
    <span className="assistance-icon" aria-hidden="true"><Icon name="Help" /></span>
    <span className="assistance-copy"><span className="assistance-title">{t.generalAssistance}</span><span className="assistance-note">{t.generalAssistanceNote}</span></span>
    <span className="assistance-arrow" aria-hidden="true"><Icon name="External link" /></span>
  </a>
  if (config.demoClient && mode === 'join') {
    return <form className="invitation-retry" onSubmit={submit}>
      <p role="status">{message}</p>
      {message === t.callUnavailable
        ? <a href="/">{t.backHome}</a>
        : <button type="submit" disabled={busy}>{t.retry}</button>}
    </form>
  }
  const manualJoin = mode === 'join'
  if (message === t.ended) return <section className="welcome call-ended">
    <div className="welcome-heading" role="status">
      <Icon name="Call complete" className="complete-icon" />
      <h1>{t.callEndedTitle}</h1>
      <p className="intro">{t.callEndedNote}</p>
    </div>
    {config.demoClient && <div className="completion-actions">
      {assistance}
      <a className="return-home" href="/">{t.returnHome}<Icon name="Home" /></a>
    </div>}
  </section>
  return <form ref={form} className={manualJoin ? 'welcome' : 'welcome welcome-home'} onSubmit={submit}>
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
        {mode === 'start' && assistance}
        {manualJoin && <button className="call-action" disabled={busy}>
          <span className="call-action-art"><Phone /></span>
          <span className="call-action-copy"><span className="call-action-title">{busy ? t.connecting : t.join}</span>
            <span className="call-action-note">{t.mediaChoice}</span></span>
          <span className="action-arrow" aria-hidden="true"><Icon name="External link" /></span>
        </button>}
      </div>
      {!manualJoin && <button className="call-action home-call-action" disabled={busy}>
        <span className="home-handset" aria-hidden="true" />
        <span className="call-action-title">{busy ? t.connecting : t.callAgent}</span>
      </button>}
      {(mode === 'join' || !config.assistanceUrl) && <button type="button" className="text-button" disabled={busy} onClick={toggleMode}>{mode === 'start' ? t.joinExisting : t.startInstead}</button>}
    </form>
}
