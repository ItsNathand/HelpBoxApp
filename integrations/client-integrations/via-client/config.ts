import labels from './labels.ts'
export const config = { ...{
  "brand": "HelpBox demo",
  "logo": {
    "src": "/assets/via-logo.svg",
    "alt": "VIA Rail Canada"
  },
  "roomPrefix": "helpbox-via-",
  "assistanceUrl": {
    "en": "https://www.viarail.ca/en/contact-us",
    "fr": "https://www.viarail.ca/fr/nous-joindre"
  },
  "waitingLink": {
    "en": "https://www.viarail.ca/en",
    "fr": "https://www.viarail.ca/fr"
  }
}, labels }
export const urls = {"client": "https://via.helpbox.live", "staff": "https://staff-via.helpbox.live"}
