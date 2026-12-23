import { useState } from 'react'
import type { FormEvent } from 'react'
import { config } from '../../webclient/src/config.ts'
import { t } from '../../webclient/src/labels.ts'
import StaffLogin from '../../webclient/src/StaffLogin.tsx'
import { signInWithPassword, demoSession, endStaffSession, isValidSession } from '../../webclient/src/supabase-auth.ts'
import { armPendingRing } from './pending-ring.ts'

export default function StaffAuth({ onSuccess, onBack }: { onSuccess: (accessToken?: string) => void, onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (config.demoStaff) armPendingRing()
    setBusy(true)
    setError('')
    try {
      const token = await signInWithPassword(email.trim(), password)
      const approved = config.demoStaff
        ? await demoSession('POST', token).catch(() => false)
        : await isValidSession(token)
      if (!approved) {
        endStaffSession(token)
        setError(t.staffAuthUnverified)
        return
      }
      onSuccess(config.demoStaff ? undefined : token)
    } catch {
      setError(t.staffAuthInvalid)
    } finally {
      setBusy(false)
    }
  }

  const form = <form className="staff-auth-form" onSubmit={submit}>
    <label className="staff-auth-label">
      {t.staffEmail}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type="email"
        autoComplete="email" placeholder={config.demoStaff ? t.staffEmailPlaceholder : undefined}
        autoCapitalize="none" autoFocus required value={email}
        onChange={(event) => { setEmail(event.target.value); setError('') }} />
    </label>
    <label className="staff-auth-label">
      {t.staffPassword}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type="password"
        placeholder={config.demoStaff ? t.staffPasswordPlaceholder : undefined}
        autoComplete="current-password" required value={password}
        onChange={(event) => { setPassword(event.target.value); setError('') }} />
    </label>
    <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
    <button className="staff-auth-submit" type="submit" disabled={busy}>
      {busy ? t.staffSigningIn : t.staffSignIn}
      {!config.demoStaff && <span aria-hidden="true">→</span>}
    </button>
  </form>

  return <StaffLogin onBack={onBack}>{form}</StaffLogin>
}
