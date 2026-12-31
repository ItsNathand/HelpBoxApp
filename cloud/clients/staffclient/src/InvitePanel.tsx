import { t } from '../../shared/src/labels.ts'
import type { CallController } from '../../shared/src/call/use-call.ts'

export default function InvitePanel({ call }: { call: CallController }) {
  return <section className="invite-panel" aria-label={call.inviteTitle}>
    <div className="invite-panel-heading">
      <span>{call.inviteTitle}</span>
      <button type="button" className="small-button" onClick={call.share}>{t.share}</button>
    </div>
    <div className="invite-link">
      <input aria-label={t.inviteLink} readOnly value={call.invite.href} onFocus={event => event.target.select()} />
      <button type="button" onClick={call.copy}>{t.copy}</button>
    </div>
  </section>
}
