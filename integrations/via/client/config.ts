import type { AppConfig } from '../../../shared/frontend/schema.ts'
import { branding } from '../config.ts'
import labels from './labels.ts'

export const config = {
  ...branding,
  assistanceUrl: {
    en: 'https://www.viarail.ca/en/contact-us',
    fr: 'https://www.viarail.ca/fr/nous-joindre',
  },
  waitingLink: { en: 'https://www.viarail.ca/en', fr: 'https://www.viarail.ca/fr' },
  labels,
} satisfies Partial<AppConfig>
