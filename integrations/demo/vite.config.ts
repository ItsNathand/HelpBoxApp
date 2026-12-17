import { fileURLToPath } from 'node:url'
import { integrationViteConfig } from '../../cloud/webclient/vite.ts'
import { clientConfig, staffConfig, urls } from './config.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

export default integrationViteConfig({
  root,
  client: clientConfig,
  staff: staffConfig,
  urls,
  staffTheme: fileURLToPath(new URL('../../cloud/webclient/public/assets/integration-layout.css', import.meta.url)),
  clientTheme: fileURLToPath(new URL('./theme-client.css', import.meta.url)),
})
