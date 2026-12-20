import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { readFile, readdir } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import type { AppConfig, AppUrls } from './src/schema.ts'

const repository = fileURLToPath(new URL('../../', import.meta.url))
const publicDir = fileURLToPath(new URL('./public/', import.meta.url))
const contentTypes: Record<string, string> = {
  '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain', '.png': 'image/png', '.webp': 'image/webp',
}

// Every app gets common assets, then brand assets, then app-specific overrides.
function integrationAssets(publicDirectories: string[] = [], theme?: string, staffLayout = false, demo = false): Plugin {
  let directories: string[]
  return {
    name: 'helpbox-integration-assets',
    configResolved(config) {
      directories = [
        resolve(repository, '..', 'assets'),
        resolve(publicDir),
        resolve(config.root, '../public'),
        resolve(config.root, 'public'),
        ...publicDirectories.map(directory => resolve(directory)),
      ]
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
    transformIndexHtml(html) {
      if (demo) html = html.replace(/<title>[^<]*<\/title>/, '<title>Demo | HelpBox</title>')
      const styles = [
        ...(staffLayout ? ['<link rel="stylesheet" href="/assets/integration-layout.css">'] : []),
        ...(theme ? ['<link rel="stylesheet" href="/assets/integration-theme.css">'] : []),
      ]
      return styles.length ? html.replace('</head>', `${styles.join('')}</head>`) : html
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
      if (theme) {
        this.emitFile({
          type: 'asset',
          fileName: 'assets/integration-theme.css',
          source: await readFile(theme),
        })
      }
    },
  }
}

interface FrontendOptions {
  root?: string
  outDir?: string
  publicDirectories?: string[]
  theme?: string
}

export function frontendConfig(
  role: 'client' | 'staff',
  config: Partial<AppConfig> = {},
  urls?: AppUrls,
  options: FrontendOptions = {},
) {
  const development = process.env.NODE_ENV === 'development'
  return defineConfig({
    root: options.root,
    publicDir,
    build: {
      copyPublicDir: false,
      outDir: options.outDir,
      emptyOutDir: options.outDir ? true : undefined,
    },
    plugins: [react(), integrationAssets(options.publicDirectories, options.theme, role === 'staff', config.demoClient || config.demoStaff)],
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

export function integrationViteConfig(input: {
  root: string
  client: Partial<AppConfig>
  staff: Partial<AppConfig>
  urls: AppUrls
  clientTheme?: string
  staffTheme?: string
}) {
  return defineConfig(({ mode }) => {
    const role = mode === 'staff' ? 'staff' : 'client'
    return frontendConfig(
      role,
      input[role],
      input.urls,
      {
        root: resolve(repository, role === 'client' ? 'clients/webclient' : 'clients/staffclient'),
        outDir: resolve(input.root, 'dist', role),
        publicDirectories: [resolve(input.root, 'public')],
        theme: role === 'client' ? input.clientTheme : input.staffTheme,
      },
    )
  })
}
