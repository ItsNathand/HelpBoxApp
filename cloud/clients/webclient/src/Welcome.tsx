import Icon from '../../shared/src/Icon.tsx'
import { useEffect, useRef } from 'react'
import { config, localizedUrl } from '../../shared/src/config.ts'
import WaitingAds from './call/WaitingAds.tsx'
import { locale, t } from '../../shared/src/labels.ts'
import { recapSteps } from '../../shared/src/recap.ts'
import { refined } from './refined-copy.ts'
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
  const { returnHome, completionMs, mode, busy, message, submit } = controller
  const steps = recapSteps(controller.recap)
  const hasRecap = steps.length > 0
  useEffect(() => {
    // A recap stays until the passenger has read it.
    if (message !== t.ended || hasRecap) return
    const timer = window.setTimeout(returnHome, completionMs)
    return () => window.clearTimeout(timer)
  }, [message, completionMs, hasRecap, returnHome])
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (mode !== 'start') return
    // Only resume a recent, explicit click on the expired-call page.
    try {
      const until = Number(sessionStorage.getItem('helpbox:new-call'))
      sessionStorage.removeItem('helpbox:new-call')
      if (until > Date.now()) form.current?.requestSubmit()
    } catch { /* Storage is optional. The regular start button still works. */ }
  }, [mode])
  const assistance = <a className="assistance-action" href={localizedUrl(config.assistanceUrl)} onClick={controller.navigate}>
    <span className="assistance-icon" aria-hidden="true"><Icon name="Help" /></span>
    <span className="assistance-copy"><span className="assistance-title">{t.generalAssistance}</span><span className="assistance-note">{t.generalAssistanceNote}</span></span>
    <span className="assistance-arrow" aria-hidden="true"><Icon name="External link" /></span>
  </a>
  if (mode === 'join') {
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
  if (message === t.ended) return <form className="welcome call-ended" onSubmit={submit}>
    <div className="welcome-heading" role="status">
      <Icon name="Call complete" className="complete-icon" />
      <h1>{t.callEndedTitle}</h1>
      <p className="intro">{t.callEndedNote}</p>
    </div>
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
  </form>
  return <form ref={form} className="welcome welcome-home" onSubmit={submit}>
    <section className="welcome-heading">
      <p className="eyebrow">{t.homeEyebrow}</p>
      <h1>{t.helpTitle}</h1>
      <p className="intro">{t.helpIntro}</p>
    </section>
    <div className="welcome-actions">
      <p className="feedback" role="status">{message}</p>
      {assistance}
    </div>
    <button className="call-action home-call-action" disabled={busy}>
      <span className="home-handset" aria-hidden="true" />
      <span className="call-action-title">{busy ? t.connecting : t.callAgent}</span>
    </button>
  </form>
}
