import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { readFile, readdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import type { AppConfig, AppUrls } from './src/schema.ts'

const repository = fileURLToPath(new URL('../', import.meta.url))
const publicDir = fileURLToPath(new URL('./public/', import.meta.url))
const contentTypes: Record<string, string> = {
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain', '.png': 'image/png', '.webp': 'image/webp',
}

// Every app gets common assets, then brand assets, then app-specific overrides.
function integrationAssets(): Plugin {
  let directories: string[]
  return {
    name: 'helpbox-integration-assets',
    configResolved(config) {
      directories = [resolve(publicDir), resolve(config.root, '../public'), resolve(config.root, 'public')]
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        try {
          const pathname = new URL(request.url || '/', 'http://localhost').pathname
          for (const directory of [...directories].reverse()) {
            const path = resolve(directory, '.' + decodeURIComponent(pathname))
            if (!path.startsWith(directory + sep)) continue
            const bytes = await readFile(path).catch(() => undefined)
            if (!bytes) continue
            response.setHeader('Content-Type', contentTypes[extname(path)] || 'application/octet-stream')
            response.end(bytes)
            return
          }
          next()
        } catch { next() }
      })
    },
    async generateBundle() {
      const files = new Map<string, string>()
      for (const directory of directories) {
        const entries = await readdir(directory, { recursive: true, withFileTypes: true }).catch(() => [])
        for (const entry of entries) {
          if (!entry.isFile()) continue
          const path = resolve(entry.parentPath, entry.name)
          files.set(path.slice(directory.length + 1).split(sep).join('/'), path)
        }
      }
      for (const [fileName, path] of files) this.emitFile({ type: 'asset', fileName, source: await readFile(path) })
    },
  }
}

export function frontendConfig(role: 'client' | 'staff', config: Partial<AppConfig> = {}, urls?: AppUrls) {
  const development = process.env.NODE_ENV === 'development'
  return defineConfig({
    publicDir,
    build: { copyPublicDir: false },
    plugins: [react(), integrationAssets()],
    resolve: { dedupe: ['react', 'react-dom', 'livekit-client', '@livekit/components-react'] },
    define: {
      __HELPBOX_CONFIG__: JSON.stringify(config),
      __HELPBOX_SUPABASE__: JSON.stringify({
        url: process.env.VITE_SUPABASE_URL || 'https://yhhvevnliwftpodmcdft.supabase.co',
        publishableKey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_Z0l0P1D0H7iSwTK9P7KwcA_66_GzX1e',
      }),
      'import.meta.env.VITE_CLIENT_URL': JSON.stringify(process.env.VITE_CLIENT_URL || (!development && urls ? urls.client : 'http://127.0.0.1:4182')),
      'import.meta.env.VITE_AGENT_URL': JSON.stringify(process.env.VITE_AGENT_URL || (!development && urls ? urls.staff : 'http://127.0.0.1:4183')),
    },
    server: {
      host: '127.0.0.1', port: role === 'client' ? 4182 : 4183, strictPort: true,
      fs: { allow: [repository] },
      proxy: { '/token': process.env.HELPBOX_BACKEND_URL || 'http://127.0.0.1:8787' },
    },
  })
}
