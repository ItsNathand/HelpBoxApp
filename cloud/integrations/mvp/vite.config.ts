import { fileURLToPath } from 'node:url'
import { integrationViteConfig } from '../../clients/webclient/vite.ts'
import { clientConfig, urls } from './config.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

// Only the customer app is built. Staff use the Demo desk.
export default integrationViteConfig({
  root,
  brand: 'demo',
  client: clientConfig,
  staff: {},
  urls,
})
