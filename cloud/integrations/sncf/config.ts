import type { AppConfig, AppUrls } from '../../clients/shared/src/schema.ts'
import type { Site } from '../../backend/src/sites/site.ts'

export const roomPrefix = 'helpbox-test-'

const branding = {
  roomPrefix,
  logo: { src: '/assets/sncf-logo.svg', alt: 'SNCF' },
} satisfies Pick<AppConfig, 'roomPrefix' | 'logo'>

export const clientConfig = {
  ...branding,
  demoClient: true,
  connectionChime: true,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  // Shown until SuperStaff change the ads in Manage Ads.
  waitingAds: [{
    src: '/assets/sncf-waiting.webp',
    alt: { en: 'SNCF Connect', fr: 'SNCF Connect', es: 'SNCF Connect', de: 'SNCF Connect', pl: 'SNCF Connect' },
  }],
  documentReminder: true,
  callLayout: 'document',
  avatarText: 'SC',
  waitTimeFormat: 'minutes',
  collapsibleInvite: true,
  labels: {
    en: { generalAssistanceNote: 'SNCF Connect support' },
    fr: { generalAssistanceNote: 'Assistance SNCF Connect' },
    pl: { generalAssistanceNote: 'Pomoc SNCF Connect' },
    es: { generalAssistanceNote: 'Ayuda de SNCF Connect' },
    de: { generalAssistanceNote: 'Hilfe von SNCF Connect' },
  },
} satisfies Partial<AppConfig>

export const staffConfig = { ...branding, demoStaff: true }

export const urls: AppUrls = {
  client: 'https://sncf.helpbox.live',
  staff: 'https://staff.sncf.helpbox.live',
}

export const site: Site = { id: 'sncf', roomPrefix, urls, client: clientConfig }
