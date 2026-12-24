import { useState } from 'react'
import type { FormEvent } from 'react'
import { t } from '../../webclient/src/labels.ts'
import { Brand } from '../../webclient/src/StaffEntry.tsx'
import { choosePassword, demoSession, endStaffSession } from '../../webclient/src/supabase-auth.ts'
import type { EmailLink } from '../../webclient/src/supabase-auth.ts'
import { armPendingRing } from './pending-ring.ts'

const fr = navigator.language.startsWith('fr')
const copy = (en: string, french: string) => fr ? french : en
const expired = copy('This link has expired or was already used. Ask for a new invitation.',
  'Ce lien a expiré ou a déjà été utilisé. Demandez une nouvelle invitation.')

// Opened from an invitation or password email.
export default function ChoosePassword({ link, done, cancel }: { link: EmailLink; done: () => void; cancel: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!('token' in link)) return
    armPendingRing()
    // Supabase accepts at most 72 bytes, and an accented letter uses more than one.
    if (new TextEncoder().encode(password).length > 72) return setError(copy('Choose a shorter password.', 'Choisissez un mot de passe plus court.'))
    setBusy(true)
    setError('')
    const result = await choosePassword(link.token, password)
    if (result === 'saved') {
      if (await demoSession('POST', link.token, true).catch(() => false)) return done()
      endStaffSession(link.token)
      setError(t.staffAuthUnverified)
    } else setError(result === 'expired' ? expired
      : result === 'weak' ? copy('Choose a stronger password.', 'Choisissez un mot de passe plus sûr.')
      : copy('Could not save your password. Try again.', 'Impossible d’enregistrer le mot de passe. Réessayez.'))
    setBusy(false)
  }

  return <main data-demo className="desk-login">
    <header><button type="button" aria-label={t.backToStaffEntry} onClick={cancel}><Brand /></button></header>
    <section className="desk-login-card" aria-labelledby="staff-auth-title">
      <h1 id="staff-auth-title">{'token' in link ? copy('Choose your password', 'Choisissez votre mot de passe') : copy('Link expired', 'Lien expiré')}</h1>
      {'token' in link ? <form className="staff-auth-form" onSubmit={submit}>
        <label className="staff-auth-label">
          {copy('New password', 'Nouveau mot de passe')}
          <input type="password" autoComplete="new-password" autoFocus required minLength={8} maxLength={72}
            placeholder={copy('At least 8 characters', '8 caractères minimum')}
            aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" value={password}
            onChange={event => { setPassword(event.target.value); setError('') }} />
        </label>
        <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
        <button className="staff-auth-submit" type="submit" disabled={busy}>
          {busy ? copy('Saving…', 'Enregistrement…') : copy('Save and sign in', 'Enregistrer et se connecter')}</button>
      </form> : <div className="staff-auth-form">
        <p role="alert" style={{ textAlign: 'center' }}>{expired}</p>
        <button className="staff-auth-submit" type="button" onClick={cancel}>{t.staffLogin}</button>
      </div>}
    </section>
  </main>
}
