import type { AppConfig, AppUrls } from '../../clients/webclient/src/schema.ts'

export const roomPrefix = 'helpbox-demo-'

const branding = { roomPrefix, brand: 'Demo', showBrandName: true }

export const clientConfig = {
  ...branding,
  requestMediaOnEntry: true,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  connectionChime: true,
  waitingAds: [
    { src: '/assets/ads/coca-cola.png', alt: { en: 'Share a Coke', fr: 'Share a Coke', pl: 'Share a Coke' } },
    { src: '/assets/ads/eurostar.webp', alt: { en: 'Eurostar: Together We Go Further', fr: 'Eurostar : Together We Go Further', pl: 'Eurostar: Together We Go Further' } },
    { src: '/assets/ads/mcdonalds.webp', alt: { en: 'McDonald’s: Destined for Greatness', fr: 'McDonald’s : Destined for Greatness', pl: 'McDonald’s: Destined for Greatness' } },
  ],
  demoClient: true,
  labels: {
    en: {
      generalAssistanceNote: 'Demo Support Center',
      joinTitle: 'Ready to join?',
      joinIntro: 'Joining the call will turn on your camera and microphone if you allow access.',
      invalid: 'This invitation is invalid. Ask for a new link or start a new call.',
    },
    fr: {
      generalAssistanceNote: 'Centre d’aide de la démo',
      joinTitle: 'On se retrouve ?',
      joinIntro: 'Votre caméra et votre micro s’activeront au début de l’appel si vous en autorisez l’accès.',
      invalid: 'Cette invitation est invalide. Demandez un nouveau lien ou lancez un nouvel appel.',
    },
    pl: {
      generalAssistanceNote: 'Centrum pomocy demo',
      joinTitle: 'Dołączasz?',
      joinIntro: 'Po dołączeniu do rozmowy kamera i mikrofon włączą się, jeśli zezwolisz na dostęp.',
      invalid: 'Zaproszenie jest nieprawidłowe. Poproś o nowy link lub rozpocznij nową rozmowę.',
    },
  },
} satisfies Partial<AppConfig>

export const staffConfig = { ...branding, demoStaff: true }

export const urls: AppUrls = {
  client: 'https://demo.helpbox.live',
  staff: 'https://staff.demo.helpbox.live',
}
