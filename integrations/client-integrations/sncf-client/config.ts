import labels from './labels.ts'
export const config = { ...{
  "brand": "HelpBox",
  "logo": {
    "src": "/assets/sncf-logo.svg",
    "alt": "SNCF"
  },
  "roomPrefix": "helpbox-test-",
  "assistanceUrl": {
    "en": "https://www.sncf-connect.com/en-en/help/contact",
    "fr": "https://www.sncf-connect.com/aide/aide-en-ligne"
  },
  "waitingImage": "/assets/sncf-waiting.webp",
  "documentReminder": true
}, labels }
export const urls = {"client": "https://sncf.helpbox.live", "staff": "https://staff.sncf.helpbox.live"}
