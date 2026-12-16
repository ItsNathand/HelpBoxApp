import { frontendConfig } from '../../../client/vite.ts'
import { branding, urls } from '../config.ts'
import type { AppConfig } from '../../../client/src/schema.ts'

const clientDesign = {
  ...branding,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  waitingImage: '/assets/sncf-waiting.webp',
  documentReminder: true,
  callLayout: 'document',
  avatarText: 'SC',
  waitTimeFormat: 'minutes',
  collapsibleInvite: true,
  labels: {
    en: { generalAssistanceNote: 'Find answers and support from SNCF Connect.' },
    fr: { generalAssistanceNote: 'Consultez l’aide et les réponses de SNCF Connect.' },
    pl: { generalAssistanceNote: 'Znajdź odpowiedzi i wsparcie SNCF Connect.' },
  },
} satisfies Partial<AppConfig>

export default frontendConfig('client', clientDesign, urls)
