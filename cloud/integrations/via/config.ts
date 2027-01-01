import type { Site } from '../../backend/src/sites/site.ts'

export const site: Site = {
  id: 'via',
  roomPrefix: 'helpbox-via-',
  urls: { client: 'https://via.helpbox.live', staff: 'https://staff.via.helpbox.live' },
  logo: { src: '/assets/via-logo.svg', alt: 'VIA Rail Canada' },
  assistanceUrl: {
    en: 'https://www.viarail.ca/en/contact-us',
    fr: 'https://www.viarail.ca/fr/nous-joindre',
  },
  waitingLink: { en: 'https://www.viarail.ca/en', fr: 'https://www.viarail.ca/fr' },
  labels: {
    en: {
      waitingAd: 'Explore VIA Rail',
      generalAssistanceNote: 'VIA Rail support',
    },
    fr: {
      waitingAd: 'Découvrir VIA Rail',
      generalAssistanceNote: 'Consultez l’aide et les réponses de VIA Rail.',
    },
    pl: {
      waitingAd: 'Poznaj VIA Rail',
      generalAssistanceNote: 'Znajdź odpowiedzi i wsparcie VIA Rail.',
    },
    es: {
      waitingAd: 'Descubrir VIA Rail',
      generalAssistanceNote: 'Encuentre respuestas y ayuda de VIA Rail.',
    },
    de: {
      waitingAd: 'VIA Rail entdecken',
      generalAssistanceNote: 'Antworten und Hilfe von VIA Rail.',
    },
  },
}
