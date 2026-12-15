const en = {
  password: 'Test password', room: 'Room code', optional: 'optional', start: 'Start call', join: 'Join call',
  connecting: 'Connecting…', waiting: 'Waiting for someone to join.', connected: 'In call',
  reconnecting: 'Reconnecting…', micOn: 'Turn microphone on', micOff: 'Mute microphone',
  camOn: 'Turn camera on', camOff: 'Turn camera off', leave: 'Leave call', ended: 'Call ended.',
  denied: 'Incorrect test password.', invalid: 'Check the room code and try again.',
  failed: 'Could not connect. Please try again.', device: 'Could not use that device. Check browser permissions.',
  audio: 'Enable audio playback', copy: 'Copy room code', copied: 'Copied', copyError: 'Select and copy the room code.',
}
const fr: typeof en = {
  password: 'Mot de passe de test', room: 'Code de salle', optional: 'facultatif', start: 'Démarrer un appel', join: 'Rejoindre l’appel',
  connecting: 'Connexion…', waiting: 'En attente d’une autre personne.', connected: 'En appel',
  reconnecting: 'Reconnexion…', micOn: 'Activer le micro', micOff: 'Couper le micro',
  camOn: 'Activer la caméra', camOff: 'Couper la caméra', leave: 'Quitter l’appel', ended: 'Appel terminé.',
  denied: 'Mot de passe incorrect.', invalid: 'Vérifiez le code de salle.',
  failed: 'Connexion impossible. Réessayez.', device: 'Vérifiez les autorisations du micro ou de la caméra.',
  audio: 'Activer le son', copy: 'Copier le code', copied: 'Code copié', copyError: 'Sélectionnez et copiez le code.',
}
const pl: typeof en = {
  password: 'Hasło testowe', room: 'Kod pokoju', optional: 'opcjonalnie', start: 'Rozpocznij rozmowę', join: 'Dołącz do rozmowy',
  connecting: 'Łączenie…', waiting: 'Oczekiwanie na drugą osobę.', connected: 'Rozmowa trwa',
  reconnecting: 'Ponowne łączenie…', micOn: 'Włącz mikrofon', micOff: 'Wycisz mikrofon',
  camOn: 'Włącz kamerę', camOff: 'Wyłącz kamerę', leave: 'Zakończ rozmowę', ended: 'Rozmowa zakończona.',
  denied: 'Nieprawidłowe hasło.', invalid: 'Sprawdź kod pokoju i spróbuj ponownie.',
  failed: 'Nie udało się połączyć. Spróbuj ponownie.', device: 'Sprawdź uprawnienia do mikrofonu lub kamery.',
  audio: 'Włącz odtwarzanie dźwięku', copy: 'Kopiuj kod pokoju', copied: 'Skopiowano', copyError: 'Zaznacz i skopiuj kod pokoju.',
}
const locale = navigator.language.split('-')[0]
document.documentElement.lang = locale === 'pl' || locale === 'fr' ? locale : 'en'
export const t = locale === 'pl' ? pl : locale === 'fr' ? fr : en
