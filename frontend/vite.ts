import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'
import type { AppConfig } from './config.ts'

export function frontendConfig(role: 'client' | 'staff', config: Partial<AppConfig> = {}, urls?: { client: string; staff: string }) {
  const development = process.env.NODE_ENV === 'development'
  return defineConfig({
    plugins: [react()],
    resolve: { dedupe: ['react', 'react-dom', 'livekit-client', '@livekit/components-react'] },
    define: {
      'import.meta.env.VITE_HELPBOX_CONFIG': JSON.stringify(JSON.stringify(config)),
      'import.meta.env.VITE_CLIENT_URL': JSON.stringify(process.env.VITE_CLIENT_URL || (!development && urls ? urls.client : 'http://127.0.0.1:4182')),
      'import.meta.env.VITE_AGENT_URL': JSON.stringify(process.env.VITE_AGENT_URL || (!development && urls ? urls.staff : 'http://127.0.0.1:4183')),
    },
    server: {
      host: '127.0.0.1', port: role === 'client' ? 4182 : 4183, strictPort: true,
      fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] },
      proxy: { '/token': process.env.HELPBOX_BACKEND_URL || 'http://127.0.0.1:8787' },
    },
  })
}
