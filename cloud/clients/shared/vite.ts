import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import type { AppConfig, AppUrls } from './src/schema.ts'

const repository = fileURLToPath(new URL('../../', import.meta.url))
const integrations = resolve(repository, 'integrations')
type Brand = 'demo' | 'sncf' | 'via'
const contentTypes: Record<string, string> = {
  '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg',
}

// Keep each integration's files out of the other builds.
function integrationAssets(brand: Brand | undefined, role: 'client' | 'staff', title?: string): Plugin {
  const files = new Map<string, string>()
  function addAssets(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const file = resolve(directory, entry.name)
      const url = `assets/${entry.name}`
      if (!entry.isFile() || !contentTypes[extname(entry.name)]) continue
      if (entry.name === `theme-${role}.css`) files.set('assets/integration-theme.css', file)
      else if (!entry.name.endsWith('.css') || entry.name === 'integration-layout.css') files.set(url, file)
    }
  }
  if (role === 'staff') addAssets(resolve(repository, 'clients/staffclient/assets'))
  addAssets(resolve(integrations, 'shared'))
  if (brand) addAssets(resolve(integrations, brand, 'assets'))

  return {
    name: 'helpbox-integration-assets',
    config() {
      // These URLs are emitted verbatim by generateBundle, including references in CSS.
      const external = Array.from(files.keys(), name => '/' + name)
      return { build: { rolldownOptions: { external } } }
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        try {
          const pathname = new URL(request.url || '/', 'http://localhost').pathname
          const path = files.get(decodeURIComponent(pathname.slice(1)))
          if (!path) return next()
          const bytes = await readFile(path)
          response.setHeader('Content-Type', contentTypes[extname(path)])
          response.end(bytes)
        } catch (error) { next(error) }
      })
    },
    transformIndexHtml(html) {
      if (title) html = html.replace(/<title>[^<]*<\/title>/, `<title>${title} | HelpBox</title>`)
      const styles = [
        ...(role === 'staff' ? ['<link rel="stylesheet" href="/assets/integration-layout.css">'] : []),
        ...(files.has('assets/integration-theme.css') ? ['<link rel="stylesheet" href="/assets/integration-theme.css">'] : []),
      ]
      return styles.length ? html.replace('</head>', `${styles.join('')}</head>`) : html
    },
    async generateBundle() {
      for (const [fileName, path] of files) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(path) })
      }
    },
  }
}

interface FrontendOptions {
  root?: string
  outDir?: string
  brand?: Brand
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
    publicDir: false,
    build: {
      outDir: options.outDir,
      emptyOutDir: options.outDir ? true : undefined,
    },
    plugins: [react(), integrationAssets(options.brand, role, config.showBrandName ? config.brand : config.logo?.alt)],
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
  brand: Brand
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
        brand: input.brand,
      },
    )
  })
}
