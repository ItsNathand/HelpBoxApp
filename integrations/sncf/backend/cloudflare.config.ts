import { bindings, defineConfig } from 'cf/config'
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'sncf-backend',
    compatibilityDate: '2026-12-15',
    workersDev: false,
    previewUrls: false,
    entrypoint,
    env: {
      LIVEKIT_URL: bindings.secret(),
      LIVEKIT_API_KEY: bindings.secret(),
      LIVEKIT_API_SECRET: bindings.secret(),
      SUPABASE_URL: bindings.secret(),
      SUPABASE_SECRET_KEY: bindings.secret(),
    }
  }
})
