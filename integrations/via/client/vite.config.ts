import { frontendConfig } from '../../../client/vite.ts'
import { branding, urls } from '../config.ts'
import labels from './labels.ts'

export default frontendConfig('client', {
  ...branding,
  assistanceUrl: {
    en: 'https://www.viarail.ca/en/contact-us',
    fr: 'https://www.viarail.ca/fr/nous-joindre',
  },
  waitingLink: { en: 'https://www.viarail.ca/en', fr: 'https://www.viarail.ca/fr' },
  labels,
}, urls)
