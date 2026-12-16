import { frontendConfig } from '../../../client/vite.ts'
import { demoConfig, urls } from '../config.ts'

export default frontendConfig('client', {
  ...demoConfig,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  waitingImage: '/assets/waiting.png',
  labels: {
    en: { generalAssistanceNote: 'Find answers and support from SNCF Connect.' },
    fr: { generalAssistanceNote: 'Consultez l’aide et les réponses de SNCF Connect.' },
    pl: { generalAssistanceNote: 'Znajdź odpowiedzi i wsparcie SNCF Connect.' },
  },
}, urls)
