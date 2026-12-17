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
    en: { generalAssistanceNote: 'SNCF Connect support' },
    fr: { generalAssistanceNote: 'Assistance SNCF Connect' },
    pl: { generalAssistanceNote: 'Pomoc SNCF Connect' },
  },
} satisfies Partial<AppConfig>

export default frontendConfig('client', clientDesign, urls)
