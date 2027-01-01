import type { AppUrls } from '../../clients/shared/src/schema.ts'

// Every account email Supabase sends, in the languages the SuperStaff portal offers.
// Publish changes with `npm run supabase:setup -- <site>`.
type Text = { en: string; fr: string; de: string; es: string }
type Email = { subject: Text; body: Text; button?: Text; code?: true; note?: Text; notification?: true }

const link = '{{ .ConfirmationURL }}'
const ignore: Text = {
  en: 'If you didn’t request this, ignore this email.',
  fr: 'Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.',
  de: 'Falls Sie dies nicht angefordert haben, ignorieren Sie diese E-Mail.',
  es: 'Si no lo ha solicitado, ignore este correo.',
}
// Its button opens the sign-in page, which offers a password reset.
const alert = {
  notification: true as const,
  button: { en: 'Open HelpBox', fr: 'Ouvrir HelpBox', de: 'HelpBox öffnen', es: 'Abrir HelpBox' },
  note: {
    en: 'If this wasn’t you, reset your password now.',
    fr: 'Si ce n’était pas vous, réinitialisez votre mot de passe dès maintenant.',
    de: 'Falls Sie das nicht waren, setzen Sie Ihr Passwort jetzt zurück.',
    es: 'Si no ha sido usted, restablezca su contraseña ahora.',
  },
}

export const emails: Record<string, Email> = {
  invite: {
    subject: { en: 'You’re invited to HelpBox', fr: 'Votre invitation à HelpBox', de: 'Ihre Einladung zu HelpBox', es: 'Su invitación a HelpBox' },
    body: {
      en: 'Choose a password to start answering calls.',
      fr: 'Choisissez un mot de passe pour commencer à répondre aux appels.',
      de: 'Legen Sie ein Passwort fest, um Anrufe entgegenzunehmen.',
      es: 'Elija una contraseña para empezar a atender llamadas.',
    },
    button: { en: 'Accept invitation', fr: 'Accepter l’invitation', de: 'Einladung annehmen', es: 'Aceptar invitación' },
  },
  recovery: {
    subject: { en: 'Reset your password', fr: 'Réinitialisez votre mot de passe', de: 'Passwort zurücksetzen', es: 'Restablezca su contraseña' },
    body: {
      en: 'Choose a new password for your HelpBox account.',
      fr: 'Choisissez un nouveau mot de passe pour votre compte HelpBox.',
      de: 'Legen Sie ein neues Passwort für Ihr HelpBox-Konto fest.',
      es: 'Elija una contraseña nueva para su cuenta de HelpBox.',
    },
    button: { en: 'Choose new password', fr: 'Choisir un mot de passe', de: 'Neues Passwort festlegen', es: 'Elegir contraseña' },
    note: ignore,
  },
  confirmation: {
    subject: { en: 'Confirm your email address', fr: 'Confirmez votre adresse e-mail', de: 'E-Mail-Adresse bestätigen', es: 'Confirme su correo electrónico' },
    body: {
      en: 'Confirm this address to activate your HelpBox account.',
      fr: 'Confirmez cette adresse pour activer votre compte HelpBox.',
      de: 'Bestätigen Sie diese Adresse, um Ihr HelpBox-Konto zu aktivieren.',
      es: 'Confirme esta dirección para activar su cuenta de HelpBox.',
    },
    button: { en: 'Confirm email', fr: 'Confirmer l’adresse', de: 'Adresse bestätigen', es: 'Confirmar correo' },
    note: ignore,
  },
  magic_link: {
    subject: { en: 'Your sign-in link', fr: 'Votre lien de connexion', de: 'Ihr Anmeldelink', es: 'Su enlace de acceso' },
    body: {
      en: 'Use this link to sign in to HelpBox.',
      fr: 'Utilisez ce lien pour vous connecter à HelpBox.',
      de: 'Melden Sie sich mit diesem Link bei HelpBox an.',
      es: 'Use este enlace para iniciar sesión en HelpBox.',
    },
    button: { en: 'Sign in', fr: 'Se connecter', de: 'Anmelden', es: 'Iniciar sesión' },
    note: ignore,
  },
  email_change: {
    subject: { en: 'Confirm your new email address', fr: 'Confirmez votre nouvelle adresse e-mail', de: 'Neue E-Mail-Adresse bestätigen', es: 'Confirme su nuevo correo electrónico' },
    body: {
      en: 'Confirm the change to {{ .NewEmail }}.',
      fr: 'Confirmez le changement vers {{ .NewEmail }}.',
      de: 'Bestätigen Sie die Änderung zu {{ .NewEmail }}.',
      es: 'Confirme el cambio a {{ .NewEmail }}.',
    },
    button: { en: 'Confirm change', fr: 'Confirmer', de: 'Änderung bestätigen', es: 'Confirmar cambio' },
    note: ignore,
  },
  reauthentication: {
    subject: { en: 'Your verification code', fr: 'Votre code de vérification', de: 'Ihr Bestätigungscode', es: 'Su código de verificación' },
    body: {
      en: 'Enter this code to continue.',
      fr: 'Saisissez ce code pour continuer.',
      de: 'Geben Sie diesen Code ein, um fortzufahren.',
      es: 'Introduzca este código para continuar.',
    },
    code: true, note: ignore,
  },
  // Also sent when an invited person chooses their first password.
  password_changed: {
    ...alert,
    subject: { en: 'Your password was updated', fr: 'Votre mot de passe a été mis à jour', de: 'Ihr Passwort wurde aktualisiert', es: 'Su contraseña se ha actualizado' },
    body: {
      en: 'The password for your HelpBox account was just updated.',
      fr: 'Le mot de passe de votre compte HelpBox vient d’être mis à jour.',
      de: 'Das Passwort für Ihr HelpBox-Konto wurde soeben aktualisiert.',
      es: 'La contraseña de su cuenta de HelpBox se acaba de actualizar.',
    },
  },
  // Sent to the previous address, which can no longer reset the password.
  email_changed: {
    notification: true,
    subject: { en: 'Your email address was changed', fr: 'Votre adresse e-mail a été modifiée', de: 'Ihre E-Mail-Adresse wurde geändert', es: 'Su correo electrónico ha cambiado' },
    body: {
      en: 'Your HelpBox account now uses {{ .Email }}.',
      fr: 'Votre compte HelpBox utilise désormais {{ .Email }}.',
      de: 'Ihr HelpBox-Konto verwendet jetzt {{ .Email }}.',
      es: 'Su cuenta de HelpBox ahora usa {{ .Email }}.',
    },
    note: {
      en: 'If this wasn’t you, contact your administrator now.',
      fr: 'Si ce n’était pas vous, contactez votre administrateur dès maintenant.',
      de: 'Falls Sie das nicht waren, kontaktieren Sie jetzt Ihren Administrator.',
      es: 'Si no ha sido usted, contacte ahora con su administrador.',
    },
  },
  phone_changed: {
    ...alert,
    subject: { en: 'Your phone number was changed', fr: 'Votre numéro de téléphone a été modifié', de: 'Ihre Telefonnummer wurde geändert', es: 'Su número de teléfono ha cambiado' },
    body: {
      en: 'Your HelpBox account now uses {{ .Phone }}.',
      fr: 'Votre compte HelpBox utilise désormais le {{ .Phone }}.',
      de: 'Ihr HelpBox-Konto verwendet jetzt {{ .Phone }}.',
      es: 'Su cuenta de HelpBox ahora usa {{ .Phone }}.',
    },
  },
  identity_linked: {
    ...alert,
    subject: { en: 'Sign-in method added', fr: 'Méthode de connexion ajoutée', de: 'Anmeldemethode hinzugefügt', es: 'Método de acceso añadido' },
    body: {
      en: 'You can now sign in to HelpBox with {{ .Provider }}.',
      fr: 'Vous pouvez désormais vous connecter à HelpBox avec {{ .Provider }}.',
      de: 'Sie können sich jetzt mit {{ .Provider }} bei HelpBox anmelden.',
      es: 'Ya puede iniciar sesión en HelpBox con {{ .Provider }}.',
    },
  },
  identity_unlinked: {
    ...alert,
    subject: { en: 'Sign-in method removed', fr: 'Méthode de connexion supprimée', de: 'Anmeldemethode entfernt', es: 'Método de acceso eliminado' },
    body: {
      en: 'You can no longer sign in to HelpBox with {{ .Provider }}.',
      fr: 'Vous ne pouvez plus vous connecter à HelpBox avec {{ .Provider }}.',
      de: 'Sie können sich nicht mehr mit {{ .Provider }} bei HelpBox anmelden.',
      es: 'Ya no puede iniciar sesión en HelpBox con {{ .Provider }}.',
    },
  },
  mfa_factor_enrolled: {
    ...alert,
    subject: { en: 'Two-step verification added', fr: 'Validation en deux étapes ajoutée', de: 'Bestätigung in zwei Schritten hinzugefügt', es: 'Verificación en dos pasos añadida' },
    body: {
      en: 'A new verification method now protects your HelpBox account.',
      fr: 'Une nouvelle méthode de vérification protège votre compte HelpBox.',
      de: 'Eine neue Bestätigungsmethode schützt jetzt Ihr HelpBox-Konto.',
      es: 'Un nuevo método de verificación protege su cuenta de HelpBox.',
    },
  },
  mfa_factor_unenrolled: {
    ...alert,
    subject: { en: 'Two-step verification removed', fr: 'Validation en deux étapes supprimée', de: 'Bestätigung in zwei Schritten entfernt', es: 'Verificación en dos pasos eliminada' },
    body: {
      en: 'A verification method was removed from your HelpBox account.',
      fr: 'Une méthode de vérification a été supprimée de votre compte HelpBox.',
      de: 'Eine Bestätigungsmethode wurde aus Ihrem HelpBox-Konto entfernt.',
      es: 'Se ha eliminado un método de verificación de su cuenta de HelpBox.',
    },
  },
}

// Supabase renders Go templates. Accounts without a language get English.
const pick = ({ en, fr, de, es }: Text) =>
  `{{ if eq .Data.language "fr" }}${fr}{{ else if eq .Data.language "de" }}${de}{{ else if eq .Data.language "es" }}${es}{{ else }}${en}{{ end }}`

const font = 'font-family:\'DM Sans\',-apple-system,\'Segoe UI\',Helvetica,Arial,sans-serif'

// Tables and inline styles, because Outlook and Gmail ignore most other CSS.
// Gmail and Outlook also ignore web fonts and use the next font in the list. The media
// query hides the font from older Outlook, which would otherwise show Times New Roman.
function html({ subject, body, button, code, note, notification }: Email, urls: AppUrls) {
  const href = notification ? urls.staff + '/' : link
  return `<!DOCTYPE html>
<html lang="${pick({ en: 'en', fr: 'fr', de: 'de', es: 'es' })}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>HelpBox</title>
<style>
@media screen {
@font-face { font-family: 'DM Sans'; src: url('${urls.client}/assets/dm-sans.ttf') format('truetype'); font-weight: 400 700; font-style: normal; }
}
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff"><tr><td align="center" style="padding:40px 24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px"><tr><td style="${font};color:#17263e">
<img src="${urls.client}/assets/helpbox-logo.png" width="48" height="48" alt="HelpBox" style="display:block;border:0">
<h1 style="margin:24px 0 8px;font-size:22px;line-height:28px;font-weight:700">${pick(subject)}</h1>
<p style="margin:0;font-size:16px;line-height:24px;color:#52617a">${pick(body)}</p>
${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td bgcolor="#2145e6"><a href="${href}" style="display:inline-block;padding:12px 22px;${font};font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none">${pick(button)}</a></td></tr></table>
` : ''}${code ? `<p style="margin:24px 0 0;font-size:32px;line-height:40px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
` : ''}${note ? `<p style="margin:24px 0 0;font-size:13px;line-height:19px;color:#52617a">${pick(note)}</p>
` : ''}</td></tr></table>
</td></tr></table>
</body>
</html>`
}

// The fields of Supabase's auth configuration that hold these emails.
export function emailSettings(urls: AppUrls) {
  const settings: Record<string, string | boolean> = {}
  for (const [name, email] of Object.entries(emails)) {
    const key = email.notification ? name + '_notification' : name
    settings['mailer_subjects_' + key] = pick(email.subject)
    settings['mailer_templates_' + key + '_content'] = html(email, urls)
    if (email.notification) settings['mailer_notifications_' + name + '_enabled'] = true
  }
  return settings
}
