import { useState } from 'react'
import type { FormEvent } from 'react'
import { t } from '../../webclient/src/labels.ts'
import { requestPasswordReset } from '../../webclient/src/supabase-auth.ts'
import { resetText } from './reset-text.ts'

export default function ForgotPassword({ address = '', onBack }: { address?: string; onBack: () => void }) {
  const [email, setEmail] = useState(address)
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'limit' | 'failed'>('idle')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setState('busy')
    setState(await requestPasswordReset(email.trim()))
  }

  const error = state === 'limit' || state === 'failed' ? resetText[state] : ''
  return <section className="desk-login-card" aria-labelledby="staff-auth-title">
    <h1 id="staff-auth-title">{resetText.title}</h1>
    {state === 'sent' ? <p className="staff-auth-sent" role="status">{resetText.sent}</p>
      : <form className="staff-auth-form" onSubmit={submit}>
        <label className="staff-auth-label">
          {t.staffEmail}
          <input type="email" autoComplete="email" autoCapitalize="none" autoFocus required maxLength={254}
            placeholder={t.staffEmailPlaceholder} aria-invalid={Boolean(error)} aria-describedby="staff-auth-error"
            value={email} onChange={event => { setEmail(event.target.value); setState('idle') }} />
        </label>
        <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
        <button className="staff-auth-submit" type="submit" disabled={state === 'busy'}>
          {state === 'busy' ? resetText.sending : resetText.send}</button>
      </form>}
    <button className="desk-back" type="button" onClick={onBack}>{resetText.back}</button>
  </section>
}
