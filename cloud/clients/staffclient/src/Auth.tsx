import { useState } from 'react'
import type { FormEvent } from 'react'
import { t } from '../../shared/src/labels.ts'
import StaffLogin from './StaffLogin.tsx'
import { signIn } from './staff-api.ts'
import ForgotPassword from './ForgotPassword.tsx'
import { armPendingRing } from './pending-ring.ts'
import { resetText } from './reset-text.ts'

export default function StaffAuth({ onSuccess, onBack }: { onSuccess: () => void, onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetting, setResetting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    armPendingRing()
    setBusy(true)
    setError('')
    const result = await signIn(email.trim(), password)
    setBusy(false)
    if (result === 'signed-in') onSuccess()
    else setError(result === 'unverified' ? t.staffAuthUnverified : t.staffAuthInvalid)
  }

  if (resetting) return <ForgotPassword address={email} onBack={() => setResetting(false)} />

  const form = <form className="staff-auth-form" onSubmit={submit}>
    <label className="staff-auth-label">
      {t.staffEmail}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type="email"
        autoComplete="email" placeholder={t.staffEmailPlaceholder}
        autoCapitalize="none" autoFocus required value={email}
        onChange={(event) => { setEmail(event.target.value); setError('') }} />
    </label>
    <label className="staff-auth-label">
      {t.staffPassword}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type="password"
        placeholder={t.staffPasswordPlaceholder}
        autoComplete="current-password" required value={password}
        onChange={(event) => { setPassword(event.target.value); setError('') }} />
    </label>
    <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
    <button className="staff-auth-submit" type="submit" disabled={busy}>
      {busy ? t.staffSigningIn : t.staffSignIn}
    </button>
    <button className="staff-auth-forgot" type="button"
      onClick={() => { setError(''); setResetting(true) }}>{resetText.link}</button>
  </form>

  return <StaffLogin onBack={onBack}>{form}</StaffLogin>
}
