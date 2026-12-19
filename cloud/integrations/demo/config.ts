import type { AppConfig, AppUrls } from '../../clients/webclient/src/schema.ts'

export const roomPrefix = 'helpbox-demo-'

const branding = { roomPrefix, brand: 'Demo', showBrandName: true }

export const clientConfig = {
  ...branding,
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
      addFileOrPhoto: 'Add details',
      generalAssistanceNote: 'Demo Support Center',
      invalid: 'This invitation is invalid. Ask for a new link or start a new call.',
    },
    fr: {
      addFileOrPhoto: 'Ajouter des détails',
      generalAssistanceNote: 'Centre d’aide de la démo',
      invalid: 'Cette invitation est invalide. Demandez un nouveau lien ou lancez un nouvel appel.',
    },
    pl: {
      addFileOrPhoto: 'Dodaj szczegóły',
      generalAssistanceNote: 'Centrum pomocy demo',
      invalid: 'Zaproszenie jest nieprawidłowe. Poproś o nowy link lub rozpocznij nową rozmowę.',
    },
  },
} satisfies Partial<AppConfig>

export const staffConfig = { ...branding, demoStaff: true }

export const urls: AppUrls = {
  client: 'https://demo.helpbox.live',
  staff: 'https://staff.demo.helpbox.live',
}
