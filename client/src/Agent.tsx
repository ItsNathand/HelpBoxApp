import type { FormEvent } from 'react'
import { t } from './labels'

interface AgentProps {
  code: string
  busy: boolean
  message: string
  onCodeChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export default function Agent({ code, busy, message, onCodeChange, onSubmit }: AgentProps) {
  return <section className="agent-welcome">
    <div className="agent-heading">
      <p className="eyebrow">{t.agentWorkspace}</p>
      <h1>{t.agentTitle}</h1>
      <p className="intro">{t.agentIntro}</p>
    </div>
    <form className="agent-join" onSubmit={onSubmit}>
      <label className="field-label">{t.callInput}
        <input autoCapitalize="none" spellCheck={false} autoComplete="off" required
          value={code} onChange={(event) => onCodeChange(event.target.value)} />
      </label>
      <p className="feedback" role="status">{message}</p>
      <button className="agent-join-button" disabled={busy || !code.trim()}>{busy ? t.connecting : t.joinClient}</button>
      <p className="agent-media-note">{t.mediaChoice}</p>
    </form>
  </section>
}
