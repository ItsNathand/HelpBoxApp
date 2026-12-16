import type { AppConfig } from '../../../shared/frontend/schema.ts'
import { branding } from '../config.ts'
import labels from './labels.ts'

export const config = {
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
  labels,
} satisfies Partial<AppConfig>
