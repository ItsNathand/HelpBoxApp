import type { Site } from '../../backend/src/sites/site.ts'

export const site: Site = {
  id: 'sncf',
  roomPrefix: 'helpbox-test-',
  urls: { client: 'https://sncf.helpbox.live', staff: 'https://staff.sncf.helpbox.live' },
  logo: { src: '/assets/sncf-logo.svg', alt: 'SNCF' },
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  waitingAds: [{
    src: '/assets/sncf-waiting.webp',
    alt: { en: 'SNCF Connect', fr: 'SNCF Connect', es: 'SNCF Connect', de: 'SNCF Connect', pl: 'SNCF Connect' },
  }],
  labels: {
    en: { generalAssistanceNote: 'SNCF Connect support' },
    fr: { generalAssistanceNote: 'Assistance SNCF Connect' },
    pl: { generalAssistanceNote: 'Pomoc SNCF Connect' },
    es: { generalAssistanceNote: 'Ayuda de SNCF Connect' },
    de: { generalAssistanceNote: 'Hilfe von SNCF Connect' },
  },
}
