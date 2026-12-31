import type { Site } from '../../backend/src/sites/site.ts'

export const site: Site = {
  id: 'demo',
  roomPrefix: 'helpbox-demo-',
  urls: { client: 'https://demo.helpbox.live', staff: 'https://staff.demo.helpbox.live' },
  boxHost: 'box.demo.helpbox.live',
  brand: 'Demo',
  assistanceUrl: { en: '/help', fr: '/help', es: '/help', de: '/help' },
  labels: {
    en: {
      generalAssistanceNote: 'Demo Support Center',
      invalid: 'This invitation is invalid. Ask for a new link or start a new call.',
    },
    fr: {
      elapsed: 'Temps d’attente',
      online: 'Connecté',
      callEndedNote: 'Prenez soin de vous.',
      pauseAds: 'Mettre les publicités en pause',
      resumeAds: 'Reprendre les publicités',
      agentName: 'Conseiller',
      waitingAgent: 'En attente d’un conseiller',
      agentCameraOff: 'Caméra du conseiller désactivée',
      waitingVideoNote: 'Gardez cet écran ouvert. Votre conseiller apparaîtra ici.',
      waitingAd: 'En attente d’un conseiller',
      noCameraSwitch: 'Aucune autre caméra n’est disponible sur cet appareil.',
      fullscreen: 'Passer en plein écran',
      homeEyebrow: 'En face à face, dès maintenant',
      helpIntro: 'Parlez à un conseiller en vidéo.',
      generalAssistance: 'Centre d’aide',
      generalAssistanceNote: 'Centre d’assistance de la démo',
      enableCameraAndMic: 'Activer la caméra et le microphone',
      disableCameraAndMic: 'Désactiver la caméra et le microphone',
      ended: 'Appel terminé. Nous sommes là quand vous avez besoin de nous.',
      stayOnCall: 'Rester en ligne',
      invalid: 'Cette invitation n’est pas valide. Demandez un nouveau lien ou lancez un nouvel appel.',
      failed: 'Connexion impossible. Veuillez réessayer.',
      device: 'Vérifiez les autorisations d’accès au microphone et à la caméra de votre navigateur, puis réessayez.',
    },
    pl: {
      generalAssistance: 'Centrum pomocy',
      generalAssistanceNote: 'Centrum pomocy demo',
      invalid: 'Zaproszenie jest nieprawidłowe. Poproś o nowy link lub rozpocznij nową rozmowę.',
    },
    es: {
      generalAssistanceNote: 'Centro de asistencia de la demo',
      invalid: 'Esta invitación no es válida. Pida un enlace nuevo o inicie una llamada nueva.',
    },
    de: {
      generalAssistanceNote: 'Demo-Supportcenter',
      invalid: 'Diese Einladung ist ungültig. Bitten Sie um einen neuen Link oder starten Sie einen neuen Anruf.',
    },
  },
}
