import Icon from '../../shared/src/Icon.tsx'
import { useEffect, useRef } from 'react'
import { config, localizedUrl } from '../../shared/src/config.ts'
import WaitingAds from './call/WaitingAds.tsx'
import Phone from '../../shared/src/Phone.tsx'
import { locale, t } from '../../shared/src/labels.ts'
import { recapSteps } from '../../shared/src/recap.ts'
import { refined } from '../../shared/src/refined-copy.ts'
import { withLanguagePrefix } from '../../shared/src/language.ts'
import type { SessionController } from '../../shared/src/use-session.ts'

const missingLabels = {
  en: ['Call not found', 'or expired', 'Start new call'],
  fr: ['Appel introuvable', 'ou expiré', 'Démarrer un nouvel appel'],
  pl: ['Nie znaleziono rozmowy', 'lub link wygasł', 'Nowa rozmowa'],
  es: ['Llamada no encontrada', 'o caducada', 'Iniciar una llamada nueva'],
  de: ['Anruf nicht gefunden', 'oder abgelaufen', 'Neuen Anruf starten'],
}

export default function Welcome({ controller }: { controller: SessionController }) {
  const { returnHome, completionMs, mode, code, busy, message, setCode, submit, toggleMode } = controller
  const steps = recapSteps(controller.recap)
  const hasRecap = steps.length > 0
  const generalAssistanceUrl = config.assistanceUrl ? localizedUrl(config.assistanceUrl) : undefined
  useEffect(() => {
    // A recap stays until the passenger has read it.
    if (message !== t.ended || hasRecap) return
    const timer = window.setTimeout(returnHome, completionMs)
    return () => window.clearTimeout(timer)
  }, [message, completionMs, hasRecap, returnHome])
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
  const assistance = generalAssistanceUrl && <a className="assistance-action" href={generalAssistanceUrl} onClick={config.demoClient ? controller.navigate : undefined}>
    <span className="assistance-icon" aria-hidden="true"><Icon name="Help" /></span>
    <span className="assistance-copy"><span className="assistance-title">{t.generalAssistance}</span><span className="assistance-note">{t.generalAssistanceNote}</span></span>
    <span className="assistance-arrow" aria-hidden="true"><Icon name="External link" /></span>
  </a>
  if (config.demoClient && mode === 'join') {
    return <form className="invitation-retry" onSubmit={submit}>
      <p role="status">{message}</p>
      {message === t.callUnavailable
        ? <a href={withLanguagePrefix('/')}>{t.backHome}</a>
        : <button type="submit" disabled={busy}>{t.retry}</button>}
    </form>
  }
  if (controller.pagePath === '/missing') {
    const [title, detail, start] = missingLabels[locale]
    return <form className="welcome call-ended" onSubmit={submit}>
      <div className="welcome-heading">
        <Icon name="Call unavailable" className="unavailable-icon" />
        <h1>{title}<br />{detail}</h1>
      </div>
      <div className="completion-actions">
        {assistance}
        <button className="call-action home-call-action" disabled={busy}>
          <span className="home-handset" aria-hidden="true" />
          <span className="call-action-title">{start}</span>
        </button>
      </div>
    </form>
  }
  const manualJoin = mode === 'join'
  if (message === t.ended) return <form className="welcome call-ended" onSubmit={submit}>
    <div className="welcome-heading" role="status">
      <Icon name="Call complete" className="complete-icon" />
      <h1>{t.callEndedTitle}</h1>
      <p className="intro">{t.callEndedNote}</p>
    </div>
    {config.demoClient && <>
      {hasRecap && <section className="recap-card">
        <h2>{refined.recap}</h2>
        <ol>{steps.map((step, i) => <li key={i}><span>{step}</span></li>)}</ol>
      </section>}
      <WaitingAds delay={0} />
      <div className="completion-actions">
        {assistance}
        <button className="call-action home-call-action" disabled={busy}>
          <span className="home-handset" aria-hidden="true" />
          <span className="call-action-title">{t.callAgent}</span>
        </button>
      </div>
    </>}
  </form>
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
