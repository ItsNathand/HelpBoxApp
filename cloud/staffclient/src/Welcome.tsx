import { t } from '../../webclient/src/labels.ts'
import type { SessionController } from '../../webclient/src/use-session.ts'

export default function Welcome({ controller }: { controller: SessionController }) {
  const { code, busy, message, setCode, submit } = controller
  return <section className="agent-welcome">
    <header className="agent-dashboard-heading">
      <p className="eyebrow">{t.agentWorkspace}</p>
      <h1>{t.agentTitle}</h1>
      <p className="intro">{t.agentIntro}</p>
    </header>
    <nav className="agent-space-nav" aria-label={t.staffSpaces}>
      <a href="#staff-call"><span>01</span>{t.staffCalls}</a>
      <a href="#staff-preparation"><span>02</span>{t.staffPreparation}</a>
      <a href="#staff-guidance"><span>03</span>{t.staffGuidance}</a>
    </nav>
    <div className="agent-dashboard-grid">
      <form className="agent-join" id="staff-call" onSubmit={submit}>
        <div className="agent-join-heading">
          <span className="agent-card-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5Z" />
              <path d="M9 10h6m-6 3h4" />
            </svg>
          </span>
          <div>
            <h2>{t.staffJoinTitle}</h2>
            <p>{t.staffJoinNote}</p>
          </div>
        </div>
        <label className="field-label">{t.callInput}
          <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
            value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
        <p className="feedback" role="status">{message}</p>
        <button className="agent-join-button" disabled={busy || !code.trim()}>{busy ? t.connecting : t.joinClient}</button>
        <p className="agent-media-note">{t.mediaChoice}</p>
      </form>
      <div className="agent-guidance">
        <section className="agent-space-card" id="staff-preparation" aria-labelledby="staff-preparation-title">
          <h2 id="staff-preparation-title">{t.staffBeforeTitle}</h2>
          <ol className="agent-space-list">
            {[t.staffBeforeMic, t.staffBeforeQuiet, t.staffBeforeDetails].map((item, index) =>
              <li key={item}><span>{`0${index + 1}`}</span><p>{item}</p></li>
            )}
          </ol>
        </section>
        <section className="agent-space-card" id="staff-guidance" aria-labelledby="staff-guidance-title">
          <h2 id="staff-guidance-title">{t.staffDuringTitle}</h2>
          <ul className="agent-space-list agent-space-list-guidance">
            {[t.staffDuringConfirm, t.staffDuringShare, t.staffDuringEnd].map(item =>
              <li key={item}><span aria-hidden="true">✓</span><p>{item}</p></li>
            )}
          </ul>
        </section>
        <aside className="agent-privacy-note">
          <span aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3 4.5 6v5.5c0 4.2 3 7.7 7.5 9.5 4.5-1.8 7.5-5.3 7.5-9.5V6Z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
          </span>
          <div><h2>{t.staffPrivacyTitle}</h2><p>{t.staffPrivacyNote}</p></div>
        </aside>
      </div>
    </div>
  </section>
}
