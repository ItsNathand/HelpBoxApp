import { frontendConfig } from '../../../client/vite.ts'
import { demoConfig, urls } from '../config.ts'

export default frontendConfig('client', {
  ...demoConfig,
  requestMediaOnEntry: true,
  assistanceUrl: {
    en: 'https://www.sncf-connect.com/en-en/help/contact',
    fr: 'https://www.sncf-connect.com/aide/aide-en-ligne',
  },
  waitingImage: '/assets/waiting.png',
  demoPreview: { image: '/assets/demo-agent.png', name: 'Tim Cook' },
  labels: {
    en: { previewWait: 'Estimated wait: 2 min', previewRole: 'Apple CEO', generalAssistanceNote: 'SNCF Connect support' },
    fr: { previewWait: 'Attente estimée : 2 min', previewRole: 'PDG d’Apple', generalAssistanceNote: 'Assistance SNCF Connect' },
    pl: { previewWait: 'Szacowany czas: 2 min', previewRole: 'Prezes Apple', generalAssistanceNote: 'Pomoc SNCF Connect' },
  },
}, urls)
