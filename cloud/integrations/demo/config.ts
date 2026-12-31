import type { AppConfig, AppUrls } from '../../clients/webclient/src/schema.ts'
import type { Site } from '../site.ts'

export const roomPrefix = 'helpbox-demo-'

const branding = { roomPrefix, brand: 'Demo', showBrandName: true }

export const clientConfig = {
  ...branding,
  assistanceUrl: {
    en: '/help',
    fr: '/help',
    es: '/help',
    de: '/help',
  },
  connectionChime: true,
  demoClient: true,
  refined: true,
  labels: {
    en: {
      generalAssistanceNote: 'Demo Support Center',
      invalid: 'This invitation is invalid. Ask for a new link or start a new call.',
    },
    fr: {
      about: 'À propos', terms: 'Conditions générales', fileAdded: 'Fichier ajouté',
      addDocument: 'Ajouter un document',
      takePhoto: 'Prendre une photo',
      addPhoto: 'Ajouter une photo', videoIn: 'Écran vidéo dans', service: 'Service client',
      localPreview: 'Aperçu local',
      close: 'Fermer',
      micActive: 'Microphone activé',
      micInactive: 'Microphone coupé',
      camActive: 'Caméra activée',
      camInactive: 'Caméra coupée',
      elapsed: 'Temps d’attente',
      online: 'Connecté',
      dialing: 'Connexion',
      returnHome: 'Retour à l’accueil',
      advertisement: 'Publicité', callEndedTitle: 'Appel terminé.', callEndedNote: 'Prenez soin de vous.', backHome: 'Retour à l’accueil',
      pauseAds: 'Mettre les publicités en pause', resumeAds: 'Reprendre les publicités',
      callInput: 'Lien d’appel ou code de salle',
      agentName: 'Conseiller', clientName: 'Client',
      waitingAgent: 'En attente d’un conseiller',
      videoCall: 'Appel vidéo', agentCameraOff: 'Caméra du conseiller désactivée',
      waitingVideoNote: 'Gardez cet écran ouvert. Votre conseiller apparaîtra ici.',
      waitTime: 'Attente', copyInvite: 'Copier le lien', waitingAd: 'En attente d’un conseiller',
      documentReady: 'Activez votre caméra, puis retournez-la pour montrer votre billet ou votre référence de réservation.',
      switchCamera: 'Retourner la caméra', noCameraSwitch: 'Aucune autre caméra n’est disponible sur cet appareil.',
      cameraSwitched: 'Caméra changée.', shareScreen: 'Partager l’écran', stopScreenShare: 'Arrêter le partage',
      screenSharing: 'Partage d’écran', fullscreen: 'Passer en plein écran', exitFullscreen: 'Quitter le plein écran',
      showDocument: 'Présenter un document',
      inviteAgent: 'Invitez votre conseiller', inviteAgentNote: 'Envoyez ce lien à votre conseiller pour qu’il puisse vous rejoindre.',
      videoHelp: 'Un peu d’aide, en face à face', helpTitle: 'Besoin d’aide ?',
      homeEyebrow: 'En face à face, dès maintenant',
      helpIntro: 'Parlez à un conseiller en vidéo.',
      generalAssistance: 'Centre d’aide',
      generalAssistanceNote: 'Centre d’assistance de la démo',
      callAgent: 'Appeler un agent',
      joinTitle: 'Échangeons', joinIntro: 'Collez le lien d’appel ou le code de salle reçu pour rejoindre la conversation.',
      start: 'Démarrer un appel', join: 'Rejoindre l’appel',
      joinExisting: 'Rejoindre un appel existant', startInstead: 'Démarrer un nouvel appel',
      mediaChoice: 'Vous choisissez quand activer votre micro et votre caméra.',
      yourCall: 'Votre appel est prêt.', connecting: 'Connexion…', connected: 'Vous êtes en ligne.',
      retry: 'Réessayer',
      enableCameraAndMic: 'Activer la caméra et le microphone',
      disableCameraAndMic: 'Désactiver la caméra et le microphone',
      reconnecting: 'Reconnexion…', micOn: 'Activer le micro', micOff: 'Couper le micro', camOn: 'Activer la caméra', camOff: 'Désactiver la caméra',
      leave: 'Quitter l’appel', ended: 'Appel terminé. Nous sommes là quand vous avez besoin de nous.',
      leaveCallPrompt: 'Quitter l’appel ?',
      stayOnCall: 'Rester en ligne',
      callUnavailable: 'Appel introuvable.', invalid: 'Cette invitation n’est pas valide. Demandez un nouveau lien ou lancez un nouvel appel.', failed: 'Connexion impossible. Veuillez réessayer.',
      device: 'Vérifiez les autorisations d’accès au microphone et à la caméra de votre navigateur, puis réessayez.', audio: 'Activer la lecture audio',
      inviteLink: 'Lien d’invitation à l’appel',
      cameraHidden: 'Vous êtes ensemble.', cameraHiddenNote: 'Sa caméra est désactivée. Vous pouvez toujours parler à l’aide de vos microphones.',
      share: 'Partager le lien', copy: 'Copier', copied: 'Lien d’invitation copié.', copyError: 'Sélectionnez le lien d’invitation ci-dessus pour le copier.',
    },
    pl: {
      generalAssistance: 'Centrum pomocy',
      generalAssistanceNote: 'Centrum pomocy demo',
      invalid: 'Zaproszenie jest nieprawidłowe. Poproś o nowy link lub rozpocznij nową rozmowę.',
    },
    es: {
      generalAssistance: 'Centro de ayuda',
      generalAssistanceNote: 'Centro de asistencia de la demo',
      callAgent: 'Llamar a un agente',
      helpTitle: '¿Necesita ayuda?',
      helpIntro: 'Hable con un agente por vídeo.',
      waitingAgent: 'Esperando a un agente',
      waitingVideoNote: 'Mantenga esta pantalla abierta. Su agente aparecerá aquí.',
      invalid: 'Esta invitación no es válida. Pida un enlace nuevo o inicie una llamada nueva.',
      leave: 'Salir de la llamada',
      about: 'Acerca de',
      terms: 'Términos y condiciones',
    },
    de: {
      generalAssistance: 'Hilfezentrum',
      generalAssistanceNote: 'Demo-Supportcenter',
      callAgent: 'Einen Berater anrufen',
      helpTitle: 'Brauchen Sie Hilfe?',
      helpIntro: 'Sprechen Sie per Video mit einem Berater.',
      waitingAgent: 'Warten auf einen Berater',
      waitingVideoNote: 'Lassen Sie diesen Bildschirm geöffnet. Ihr Berater erscheint hier.',
      invalid: 'Diese Einladung ist ungültig. Bitten Sie um einen neuen Link oder starten Sie einen neuen Anruf.',
      leave: 'Anruf verlassen',
      about: 'Über uns',
      terms: 'Nutzungsbedingungen',
    },
  },
} satisfies Partial<AppConfig>

export const staffConfig = { ...branding, demoStaff: true, predictiveStaffing: true }

export const urls: AppUrls = {
  client: 'https://demo.helpbox.live',
  staff: 'https://staff.demo.helpbox.live',
}

export const site: Site = { id: 'demo', roomPrefix, urls, client: clientConfig, boxHost: 'box.demo.helpbox.live' }
