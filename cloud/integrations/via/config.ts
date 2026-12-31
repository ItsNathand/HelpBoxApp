import type { AppConfig, AppUrls } from '../../clients/shared/src/schema.ts'
import type { Site } from '../../backend/src/sites/site.ts'
import labels from './labels.ts'

export const roomPrefix = 'helpbox-via-'

const branding = {
  roomPrefix,
  logo: { src: '/assets/via-logo.svg', alt: 'VIA Rail Canada' },
} satisfies Pick<AppConfig, 'roomPrefix' | 'logo'>

export const clientConfig = {
  ...branding,
  demoClient: true,
  connectionChime: true,
  assistanceUrl: {
    en: 'https://www.viarail.ca/en/contact-us',
    fr: 'https://www.viarail.ca/fr/nous-joindre',
  },
  waitingLink: { en: 'https://www.viarail.ca/en', fr: 'https://www.viarail.ca/fr' },
  labels,
} satisfies Partial<AppConfig>

export const staffConfig = { ...branding, demoStaff: true }

export const urls: AppUrls = {
  client: 'https://via.helpbox.live',
  staff: 'https://staff-via.helpbox.live',
}

export const site: Site = { id: 'via', roomPrefix, urls, client: clientConfig }
