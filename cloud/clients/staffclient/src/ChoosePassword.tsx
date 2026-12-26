import { useState } from 'react'
import type { FormEvent } from 'react'
import { locale, t } from '../../webclient/src/labels.ts'
import { Brand } from '../../webclient/src/StaffEntry.tsx'
import { choosePassword, demoSession, endStaffSession } from '../../webclient/src/supabase-auth.ts'
import type { EmailLink } from '../../webclient/src/supabase-auth.ts'
import ForgotPassword from './ForgotPassword.tsx'
import { armPendingRing } from './pending-ring.ts'
import { resetText } from './reset-text.ts'

const en = {
  title: 'Choose your password', expiredTitle: 'Link expired',
  label: 'New password', hint: 'At least 8 characters', save: 'Save and sign in', saving: 'Saving…',
  expired: 'This link has expired or was already used. Request a new one.',
  tooLong: 'Choose a shorter password.', weak: 'Choose a stronger password.',
  failed: 'Could not save your password. Try again.',
}
const translations: Record<string, typeof en> = {
  fr: {
    title: 'Choisissez votre mot de passe', expiredTitle: 'Lien expiré',
    label: 'Nouveau mot de passe', hint: '8 caractères minimum', save: 'Enregistrer et se connecter', saving: 'Enregistrement…',
    expired: 'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.',
    tooLong: 'Choisissez un mot de passe plus court.', weak: 'Choisissez un mot de passe plus sûr.',
    failed: 'Impossible d’enregistrer le mot de passe. Réessayez.',
  },
  de: {
    title: 'Passwort festlegen', expiredTitle: 'Link abgelaufen',
    label: 'Neues Passwort', hint: 'Mindestens 8 Zeichen', save: 'Speichern und anmelden', saving: 'Wird gespeichert…',
    expired: 'Dieser Link ist abgelaufen oder wurde bereits verwendet. Fordern Sie einen neuen an.',
    tooLong: 'Wählen Sie ein kürzeres Passwort.', weak: 'Wählen Sie ein stärkeres Passwort.',
    failed: 'Das Passwort konnte nicht gespeichert werden. Versuchen Sie es erneut.',
  },
  es: {
    title: 'Elija su contraseña', expiredTitle: 'Enlace caducado',
    label: 'Nueva contraseña', hint: 'Mínimo 8 caracteres', save: 'Guardar e iniciar sesión', saving: 'Guardando…',
    expired: 'Este enlace ha caducado o ya se ha utilizado. Solicite uno nuevo.',
    tooLong: 'Elija una contraseña más corta.', weak: 'Elija una contraseña más segura.',
    failed: 'No se pudo guardar la contraseña. Inténtelo de nuevo.',
  },
  pl: {
    title: 'Ustaw hasło', expiredTitle: 'Link wygasł',
    label: 'Nowe hasło', hint: 'Co najmniej 8 znaków', save: 'Zapisz i zaloguj się', saving: 'Zapisywanie…',
    expired: 'Ten link wygasł lub został już użyty. Poproś o nowy.',
    tooLong: 'Wybierz krótsze hasło.', weak: 'Wybierz silniejsze hasło.',
    failed: 'Nie udało się zapisać hasła. Spróbuj ponownie.',
  },
}
const text = translations[locale] ?? en

// Opened from an invitation or password email.
export default function ChoosePassword({ link, done, cancel }: { link: EmailLink; done: () => void; cancel: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [resetting, setResetting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!('token' in link)) return
    armPendingRing()
    // Supabase accepts at most 72 bytes, and an accented letter uses more than one.
    if (new TextEncoder().encode(password).length > 72) return setError(text.tooLong)
    setBusy(true)
    setError('')
    const result = await choosePassword(link.token, password)
    if (result === 'saved') {
      if (await demoSession('POST', link.token, true).catch(() => false)) return done()
      endStaffSession(link.token)
      setError(t.staffAuthUnverified)
    } else setError(result === 'expired' ? text.expired
      : result === 'weak' ? text.weak
      : text.failed)
    setBusy(false)
  }

  return <main data-demo className="desk-login">
    <header><button type="button" aria-label={t.backToStaffEntry} onClick={cancel}><Brand /></button></header>
    {resetting ? <ForgotPassword onBack={cancel} /> : <section className="desk-login-card" aria-labelledby="staff-auth-title">
      <h1 id="staff-auth-title">{'token' in link ? text.title : text.expiredTitle}</h1>
      {'token' in link ? <form className="staff-auth-form" onSubmit={submit}>
        <label className="staff-auth-label">
          {text.label}
          <input type="password" autoComplete="new-password" autoFocus required minLength={8} maxLength={72}
            placeholder={text.hint}
            aria-invalid={Boolean(error)} aria-describedby="staff-auth-error" value={password}
            onChange={event => { setPassword(event.target.value); setError('') }} />
        </label>
        <p className="staff-auth-error" id="staff-auth-error" role="alert">{error}</p>
        <button className="staff-auth-submit" type="submit" disabled={busy}>
          {busy ? text.saving : text.save}</button>
      </form> : <div className="staff-auth-form">
        <p role="alert" style={{ textAlign: 'center' }}>{text.expired}</p>
        <button className="staff-auth-submit" type="button" onClick={() => setResetting(true)}>{resetText.send}</button>
      </div>}
    </section>}
  </main>
}
