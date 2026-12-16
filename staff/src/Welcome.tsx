import { t } from '../../shared/frontend/labels.ts'
import type { SessionController } from '../../shared/frontend/use-session.ts'

export default function Welcome({ controller }: { controller: SessionController }) {
  const { code, busy, message, setCode, submit } = controller
  return <section className="agent-welcome">
    <div className="agent-heading">
      <p className="eyebrow">{t.agentWorkspace}</p>
      <h1>{t.agentTitle}</h1>
      <p className="intro">{t.agentIntro}</p>
    </div>
    <form className="agent-join" onSubmit={submit}>
      <label className="field-label">{t.callInput}
        <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
          value={code} onChange={(event) => setCode(event.target.value)} />
      </label>
      <p className="feedback" role="status">{message}</p>
      <button className="agent-join-button" disabled={busy || !code.trim()}>{busy ? t.connecting : t.joinClient}</button>
      <p className="agent-media-note">{t.mediaChoice}</p>
    </form>
  </section>
}
