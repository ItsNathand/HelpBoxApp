import { useState } from 'react'
import type { FormEvent } from 'react'
import { config } from '../../webclient/src/config.ts'
import { t } from '../../webclient/src/labels.ts'
import StaffLogin from '../../webclient/src/StaffLogin.tsx'
import { signInWithPassword, isValidSession, endStaffSession } from '../../webclient/src/supabase-auth.ts'

export const localTestAccessToken = 'local-staff-test'

export default function StaffAuth({ onSuccess, onBack }: { onSuccess: (accessToken: string) => void, onBack: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const localTestLogin = import.meta.env.DEV

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (localTestLogin && email.trim().toLowerCase() === 'root' && password === 'root') {
        onSuccess(localTestAccessToken)
        return
      }
      const token = await signInWithPassword(email.trim(), password)
      if (config.demoStaff && !await isValidSession(token)) {
        endStaffSession(token)
        setError(t.staffAuthUnverified)
        return
      }
      onSuccess(token)
    } catch {
      setError(t.staffAuthInvalid)
    } finally {
      setBusy(false)
    }
  }

  const form = <form className="staff-auth-form" onSubmit={submit}>
    <label className="staff-auth-label">
      {localTestLogin ? t.staffEmailOrTestUsername : t.staffEmail}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type={localTestLogin ? 'text' : 'email'}
        autoComplete={localTestLogin ? 'username' : 'email'} placeholder={config.demoStaff ? t.staffEmailPlaceholder : undefined}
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
