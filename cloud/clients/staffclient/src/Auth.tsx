import { useState } from 'react'
import type { FormEvent } from 'react'
import { config } from '../../webclient/src/config.ts'
import { signInWithPassword, isValidSession, endStaffSession } from '../../webclient/src/supabase-auth.ts'

const french = navigator.language.toLowerCase().startsWith('fr')
export const localTestAccessToken = 'local-staff-test'

export default function StaffAuth({ onSuccess, onBack }: { onSuccess: (accessToken: string) => void, onBack?: () => void }) {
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
        setError(french ? 'Accès agent non confirmé.' : 'Could not verify staff access.')
        return
      }
      onSuccess(token)
    } catch {
      setError(french ? 'Adresse e-mail ou mot de passe incorrect.' : 'The email or password is incorrect.')
    } finally {
      setBusy(false)
    }
  }

  const form = <form className="staff-auth-form" onSubmit={submit}>
    <label className="staff-auth-label">
      {localTestLogin
        ? (french ? 'Adresse e-mail ou identifiant de test' : 'Email address or test username')
        : (french ? 'Adresse e-mail' : 'Email address')}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type={localTestLogin ? 'text' : 'email'}
        autoComplete={localTestLogin ? 'username' : 'email'} placeholder={config.demoStaff ? (french ? 'vous@exemple.fr' : 'you@example.com') : undefined}
        autoCapitalize="none" autoFocus required value={email}
        onChange={(event) => { setEmail(event.target.value); setError('') }} />
    </label>
    <label className="staff-auth-label">
      {french ? 'Mot de passe' : 'Password'}
      <input aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" type="password"
        placeholder={config.demoStaff ? (french ? 'Saisissez votre mot de passe' : 'Enter your password') : undefined}
        autoComplete="current-password" required value={password}
        onChange={(event) => { setPassword(event.target.value); setError('') }} />
    </label>
    <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
    <button className="staff-auth-submit" type="submit" disabled={busy}>
      {busy ? (french ? 'Connexion…' : 'Signing in…') : (french ? 'Se connecter' : 'Sign in')}
      {!config.demoStaff && <span aria-hidden="true">→</span>}
    </button>
  </form>

  if (config.demoStaff) return <section className="desk-login-card" aria-labelledby="staff-auth-title">
    <h1 id="staff-auth-title">{french ? 'Connexion agent' : 'Staff login'}</h1>
    <p>{french ? 'Connectez-vous pour répondre aux appels vidéo.' : 'Sign in to answer video calls.'}</p>
    {form}
    <button className="desk-back" type="button" onClick={onBack}>
      {french ? 'Retour à l’accueil agent' : 'Back to staff entry'} <span aria-hidden="true">↗</span>
    </button>
  </section>

  return <main className="staff-auth-page">
    <div className="staff-auth-glow" aria-hidden="true" />
    <section className="staff-auth-card" aria-labelledby="staff-auth-title">
      <div className="staff-auth-brand">
        {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
        {config.logo && <span className="brand-divider" aria-hidden="true" />}
        {config.showBrandName && <>
          <span className="brand">{config.brand}</span>
          <span className="brand-divider" aria-hidden="true" />
        </>}
        <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" />
      </div>
      <div className="staff-auth-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M7.5 10V7.25a4.5 4.5 0 0 1 9 0V10" />
          <rect x="5" y="10" width="14" height="11" rx="2.5" />
          <circle cx="12" cy="15" r="1" />
          <path d="M12 16v2" />
        </svg>
      </div>
      <p className="staff-auth-eyebrow">{french ? 'ESPACE AGENT' : 'STAFF WORKSPACE'}</p>
      <h1 id="staff-auth-title">{french ? 'Content de vous revoir' : 'Welcome back'}</h1>
      <p className="staff-auth-intro">
        {french ? 'Connectez-vous pour rejoindre votre espace de travail sécurisé.' : 'Sign in to continue to your secure workspace.'}
      </p>
      {form}
      {localTestLogin && <p className="staff-auth-test-note">Local UI test only: <code>root / root</code>. Calls require a real staff account.</p>}
      <p className="staff-auth-footnote">
        <span className="staff-auth-status" aria-hidden="true" />
        {french ? 'Portail sécurisé du personnel' : 'Secure staff portal'}
      </p>
    </section>
    <p className="staff-auth-caption">{french ? 'Un espace de travail simple et sécurisé.' : 'A calm, secure space for every conversation.'}</p>
  </main>
}
