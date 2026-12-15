import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendRoot = fileURLToPath(new URL('.', import.meta.url))

export function appConfig(role: 'client' | 'agent') {
  return defineConfig(({ command }) => ({
    root: resolve(frontendRoot, role),
    publicDir: resolve(frontendRoot, 'public'),
    envDir: frontendRoot,
    cacheDir: resolve(frontendRoot, 'node_modules/.vite', role),
    plugins: [react()],
    define: {
      'import.meta.env.VITE_CLIENT_URL': JSON.stringify(process.env.VITE_CLIENT_URL || (command === 'serve'
        ? 'http://127.0.0.1:4182' : 'https://frontend.nathan1demers.workers.dev')),
      'import.meta.env.VITE_AGENT_URL': JSON.stringify(process.env.VITE_AGENT_URL || (command === 'serve'
        ? 'http://127.0.0.1:4183' : 'https://agent.nathan1demers.workers.dev')),
    },
    server: {
      host: '127.0.0.1',
      port: role === 'client' ? 4182 : 4183,
      strictPort: true,
      fs: { allow: [frontendRoot] },
      proxy: { '/token': process.env.HELPBOX_BACKEND_URL || 'http://127.0.0.1:8787' },
    },
    build: { outDir: resolve(frontendRoot, 'dist', role), emptyOutDir: true },
  }))
}
