import labels from './labels.ts'
export const config = { ...{
  "brand": "HelpBox demo",
  "logo": {
    "src": "/assets/via-logo.svg",
    "alt": "VIA Rail Canada"
  },
  "roomPrefix": "helpbox-via-"
}, labels }
export const urls = {"client": "https://via.helpbox.live", "staff": "https://staff-via.helpbox.live"}
