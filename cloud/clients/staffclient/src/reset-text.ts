import { locale } from '../../webclient/src/labels.ts'

const en = {
  link: 'Forgot password?', title: 'Reset your password', send: 'Email me a link', sending: 'Sending…',
  sent: 'If this address has an account, a link is on its way.',
  limit: 'Please wait a minute, then try again.', failed: 'Could not send the email. Try again.', back: 'Back to sign in',
}
const translations: Record<string, typeof en> = {
  fr: {
    link: 'Mot de passe oublié ?', title: 'Réinitialiser le mot de passe', send: 'Recevoir un lien', sending: 'Envoi…',
    sent: 'Si un compte existe pour cette adresse, un lien vient d’être envoyé.',
    limit: 'Patientez une minute, puis réessayez.', failed: 'Impossible d’envoyer l’e-mail. Réessayez.', back: 'Retour à la connexion',
  },
  de: {
    link: 'Passwort vergessen?', title: 'Passwort zurücksetzen', send: 'Link anfordern', sending: 'Wird gesendet…',
    sent: 'Falls es ein Konto mit dieser Adresse gibt, ist ein Link unterwegs.',
    limit: 'Warten Sie eine Minute und versuchen Sie es erneut.', failed: 'Die E-Mail konnte nicht gesendet werden. Versuchen Sie es erneut.', back: 'Zurück zur Anmeldung',
  },
  es: {
    link: '¿Olvidó su contraseña?', title: 'Restablecer la contraseña', send: 'Recibir un enlace', sending: 'Enviando…',
    sent: 'Si existe una cuenta con esta dirección, recibirá un enlace.',
    limit: 'Espere un minuto e inténtelo de nuevo.', failed: 'No se pudo enviar el correo. Inténtelo de nuevo.', back: 'Volver a iniciar sesión',
  },
  pl: {
    link: 'Nie pamiętasz hasła?', title: 'Zresetuj hasło', send: 'Wyślij link', sending: 'Wysyłanie…',
    sent: 'Jeśli istnieje konto z tym adresem, link jest już w drodze.',
    limit: 'Odczekaj minutę i spróbuj ponownie.', failed: 'Nie udało się wysłać wiadomości. Spróbuj ponownie.', back: 'Wróć do logowania',
  },
}
export const resetText = translations[locale] ?? en
