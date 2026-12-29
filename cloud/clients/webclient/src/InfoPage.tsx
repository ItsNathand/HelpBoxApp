import type { SessionController } from './use-session.ts'
import { config } from './config.ts'
import { locale, t } from './labels.ts'
import Icon from './Icon.tsx'
import { refined } from './refined-copy.ts'
import BackLink from './BackLink.tsx'

const terms = {
  en: [
    ['Using the demo', 'Use this demo to try a video call with an agent. An agent may not be available. For urgent help, use the appropriate emergency or support service.'],
    ['Camera and microphone', 'If you allow access, the demo turns on both devices when you join. Tap your preview to turn both off. Choose “Leave call” to end the call.'],
    ['Files and photos', 'Use sample files you have permission to share. Leave out passwords, personal details and confidential information. Selecting a file uploads it immediately, even while you wait. The agent who joins can view and download it.'],
    ['Respect other people', 'Keep your call link private. Do not harass anyone, disrupt the service or record or share a conversation without everyone’s permission.'],
  ],
  fr: [
    ['Utiliser la démo', 'Utilisez cette démo pour essayer un appel vidéo avec un conseiller. Un conseiller peut ne pas être disponible. En cas d’urgence, contactez le service d’urgence ou d’assistance compétent.'],
    ['Caméra et microphone', 'Si vous autorisez l’accès, la démo active les deux appareils dès que vous rejoignez l’appel. Touchez votre aperçu pour les désactiver. Choisissez « Quitter l’appel » pour terminer.'],
    ['Fichiers et photos', 'Utilisez des fichiers d’exemple que vous avez le droit de partager. N’envoyez pas de mots de passe, de données personnelles ni d’informations confidentielles. Le fichier est envoyé dès sa sélection, même pendant l’attente. Le conseiller qui rejoint l’appel peut le consulter et le télécharger.'],
    ['Respectez les autres', 'Gardez le lien de votre appel privé. Ne harcelez personne, ne perturbez pas le service et n’enregistrez ni ne partagez une conversation sans l’autorisation de tous les participants.'],
  ],
  pl: [
    ['Korzystanie z wersji demo', 'Tutaj możesz przetestować rozmowę wideo z konsultantem. Konsultant może być niedostępny. W nagłych sytuacjach skontaktuj się z odpowiednimi służbami.'],
    ['Kamera i mikrofon', 'Jeśli zezwolisz na dostęp, oba urządzenia włączą się po dołączeniu do rozmowy. Dotknij swojego podglądu, aby wyłączyć oba. Opuść rozmowę, aby ją zakończyć.'],
    ['Pliki i zdjęcia', 'Używaj przykładowych plików, które możesz udostępniać. Pomiń hasła, dane osobowe i informacje poufne. Plik jest wysyłany od razu po wybraniu, nawet podczas oczekiwania. Konsultant może go wyświetlić i pobrać po dołączeniu do rozmowy.'],
    ['Szacunek dla innych', 'Zachowaj link do rozmowy dla siebie. Nie nękaj innych osób ani nie zakłócaj działania usługi. Nie nagrywaj ani nie udostępniaj rozmowy bez zgody wszystkich uczestników.'],
  ],
  es: [
    ['Usar la demo', 'Use esta demo para probar una videollamada con un agente. Puede que no haya un agente disponible. En caso de urgencia, use el servicio de emergencia o asistencia correspondiente.'],
    ['Cámara y micrófono', 'Si permite el acceso, la demo activa ambos dispositivos al unirse. Toque su vista previa para desactivarlos. Elija «Salir de la llamada» para terminar.'],
    ['Archivos y fotos', 'Use archivos de ejemplo que tenga permiso para compartir. No envíe contraseñas, datos personales ni información confidencial. El archivo se sube en cuanto lo selecciona, incluso mientras espera. El agente que se una puede verlo y descargarlo.'],
    ['Respetar a los demás', 'Mantenga privado el enlace de su llamada. No acose a nadie, no interrumpa el servicio y no grabe ni comparta una conversación sin el permiso de todos.'],
  ],
  de: [
    ['Die Demo nutzen', 'Nutzen Sie diese Demo, um einen Videoanruf mit einem Berater auszuprobieren. Ein Berater ist möglicherweise nicht verfügbar. In dringenden Fällen wenden Sie sich an den zuständigen Notdienst oder Support.'],
    ['Kamera und Mikrofon', 'Wenn Sie den Zugriff erlauben, schaltet die Demo beide Geräte beim Beitritt ein. Tippen Sie auf Ihre Vorschau, um beide auszuschalten. Wählen Sie „Anruf verlassen“, um den Anruf zu beenden.'],
    ['Dateien und Fotos', 'Verwenden Sie Beispieldateien, die Sie teilen dürfen. Senden Sie keine Passwörter, persönlichen Daten oder vertraulichen Informationen. Die Datei wird sofort nach der Auswahl hochgeladen, auch während Sie warten. Der Berater kann sie ansehen und herunterladen.'],
    ['Andere respektieren', 'Halten Sie Ihren Anruflink privat. Belästigen Sie niemanden, stören Sie den Dienst nicht und zeichnen oder teilen Sie kein Gespräch ohne die Zustimmung aller Beteiligten.'],
  ],
}

// Real services replace the sentences written for people trying the demo.
const serviceTerms: typeof terms = {
  en: [
    ['Using this service', 'Talk to an agent by video. An agent may not be available. For urgent help, use the appropriate emergency or support service.'],
    ['Camera and microphone', 'If you allow access, both devices turn on when you join. Tap your preview to turn both off. Choose “Leave call” to end the call.'],
    ['Files and photos', 'Only send files you have permission to share. Leave out passwords and payment details. Selecting a file uploads it immediately, even while you wait. The agent who joins can view and download it.'],
    terms.en[3],
  ],
  fr: [
    ['Utiliser ce service', 'Échangez en vidéo avec un conseiller. Un conseiller peut ne pas être disponible. En cas d’urgence, contactez le service d’urgence ou d’assistance compétent.'],
    ['Caméra et microphone', 'Si vous autorisez l’accès, les deux appareils s’activent dès que vous rejoignez l’appel. Touchez votre aperçu pour les désactiver. Choisissez « Quitter l’appel » pour terminer.'],
    ['Fichiers et photos', 'Envoyez uniquement des fichiers que vous avez le droit de partager, sans mots de passe ni données de paiement. Le fichier est envoyé dès sa sélection, même pendant l’attente. Le conseiller qui rejoint l’appel peut le consulter et le télécharger.'],
    terms.fr[3],
  ],
  pl: [
    ['Korzystanie z usługi', 'Porozmawiaj z konsultantem przez wideo. Konsultant może być niedostępny. W nagłych sytuacjach skontaktuj się z odpowiednimi służbami.'],
    terms.pl[1],
    ['Pliki i zdjęcia', 'Wysyłaj tylko pliki, które możesz udostępniać. Pomiń hasła i dane płatnicze. Plik jest wysyłany od razu po wybraniu, nawet podczas oczekiwania. Konsultant może go wyświetlić i pobrać po dołączeniu do rozmowy.'],
    terms.pl[3],
  ],
  es: [
    ['Usar este servicio', 'Hable por vídeo con un agente. Puede que no haya un agente disponible. En caso de urgencia, use el servicio de emergencia o asistencia correspondiente.'],
    ['Cámara y micrófono', 'Si permite el acceso, ambos dispositivos se activan al unirse. Toque su vista previa para desactivarlos. Elija «Salir de la llamada» para terminar.'],
    ['Archivos y fotos', 'Envíe solo archivos que tenga permiso para compartir, sin contraseñas ni datos de pago. El archivo se sube en cuanto lo selecciona, incluso mientras espera. El agente que se una puede verlo y descargarlo.'],
    terms.es[3],
  ],
  de: [
    ['Diesen Dienst nutzen', 'Sprechen Sie per Video mit einem Berater. Ein Berater ist möglicherweise nicht verfügbar. In dringenden Fällen wenden Sie sich an den zuständigen Notdienst oder Support.'],
    ['Kamera und Mikrofon', 'Wenn Sie den Zugriff erlauben, werden beide Geräte beim Beitritt eingeschaltet. Tippen Sie auf Ihre Vorschau, um beide auszuschalten. Wählen Sie „Anruf verlassen“, um den Anruf zu beenden.'],
    ['Dateien und Fotos', 'Senden Sie nur Dateien, die Sie teilen dürfen, ohne Passwörter oder Zahlungsdaten. Die Datei wird sofort nach der Auswahl hochgeladen, auch während Sie warten. Der Berater kann sie ansehen und herunterladen.'],
    terms.de[3],
  ],
}

const aboutTitle = { en: 'About HelpBox', fr: 'À propos de HelpBox', pl: 'O HelpBox', es: 'Acerca de HelpBox', de: 'Über HelpBox' }
const introduction = {
  en: ['Video help for passengers', 'HelpBox connects you with an agent by video from your phone or a kiosk at a station or airport.', 'Learn more', 'Return to call'],
  fr: ['Une aide en vidéo pour les voyageurs', 'HelpBox vous met en relation avec un conseiller en vidéo depuis votre téléphone ou une borne en gare ou à l’aéroport.', 'En savoir plus', 'Retour à l’appel'],
  pl: ['Pomoc wideo dla podróżnych', 'HelpBox umożliwia rozmowę wideo z konsultantem przez telefon lub kiosk na dworcu albo lotnisku.', 'Dowiedz się więcej', 'Wróć do rozmowy'],
  es: ['Ayuda en vídeo para viajeros', 'HelpBox le conecta por vídeo con un agente desde su teléfono o un quiosco en una estación o aeropuerto.', 'Más información', 'Volver a la llamada'],
  de: ['Videohilfe für Fahrgäste', 'HelpBox verbindet Sie per Video mit einem Berater über Ihr Telefon oder einen Kiosk am Bahnhof oder Flughafen.', 'Mehr erfahren', 'Zurück zum Anruf'],
}

export const returnToCallLabel = introduction[locale][3]

type InfoProps = Pick<SessionController, 'navigate' | 'session'> & { path: '/about' | '/terms' }

export default function InfoPage({ path, navigate, session }: InfoProps) {
  const isAbout = path === '/about'
  const [title, description, learnMore] = introduction[locale]
  return <article className={isAbout ? 'demo-about' : 'demo-terms'}>
    <BackLink controller={{ session, navigate }} />
    <h1>{isAbout ? aboutTitle[locale] : config.refined && refined.terms || t.terms}</h1>
    {isAbout ? <section>
      <h2>{title}</h2>
      <p>{config.refined ? refined.about : description}</p>
      <a className="learn-more" href="https://helpbox.live/" target="_blank" rel="noreferrer">{learnMore}<Icon name="External link" /></a>
    </section> : (config.logo ? serviceTerms : terms)[locale].map(([heading, body]) => <section key={heading}>
      <h2>{heading}</h2>
      <p>{body}</p>
    </section>)}
  </article>
}
