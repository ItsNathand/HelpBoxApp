import { config, localizedUrl } from '../../shared/frontend/config.ts'
import Phone from '../../shared/frontend/Phone.tsx'
import { t } from '../../shared/frontend/labels.ts'
import type { SessionController } from '../../shared/frontend/use-session.ts'

export default function Welcome({ controller }: { controller: SessionController }) {
  const { mode, code, busy, message, setCode, submit, toggleMode } = controller
  const generalAssistanceUrl = config.assistanceUrl ? localizedUrl(config.assistanceUrl) : undefined
  return <form className={mode === 'start' ? 'welcome welcome-home' : 'welcome'} onSubmit={submit}>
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
      {!config.assistanceUrl && <button type="button" className="text-button" disabled={busy} onClick={toggleMode}>{mode === 'start' ? t.joinExisting : t.startInstead}</button>}
    </form>
}
