import { fileURLToPath } from 'node:url'
import { integrationViteConfig } from '../../clients/webclient/vite.ts'
import { clientConfig, staffConfig, urls } from './config.ts'

const root = fileURLToPath(new URL('.', import.meta.url))

export default integrationViteConfig({
  root,
  client: clientConfig,
  staff: staffConfig,
  urls,
  clientTheme: fileURLToPath(new URL('./theme-client.css', import.meta.url)),
  staffTheme: fileURLToPath(new URL('./theme-staff.css', import.meta.url)),
})
