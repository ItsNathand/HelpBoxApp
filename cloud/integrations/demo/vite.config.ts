import { fileURLToPath } from 'node:url'
import { integrationViteConfig } from '../../clients/webclient/vite.ts'
import { clientConfig, staffConfig, urls } from './config.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

export default integrationViteConfig({
  root,
  brand: 'demo',
  client: clientConfig,
  staff: staffConfig,
  urls,
})
