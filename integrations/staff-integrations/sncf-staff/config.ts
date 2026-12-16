import labels from './labels.ts'
export const config = { ...{
  "brand": "HelpBox",
  "logo": {
    "src": "/assets/sncf-logo.svg",
    "alt": "SNCF"
  },
  "roomPrefix": "helpbox-test-"
}, labels }
export const urls = {"client": "https://sncf.helpbox.live", "staff": "https://staff.sncf.helpbox.live"}
