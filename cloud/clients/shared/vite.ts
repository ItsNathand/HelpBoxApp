import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import { readdirSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'
import { createSiteWorker } from '../../backend/src/sites/site-worker.ts'
import type { Site } from '../../backend/src/sites/site.ts'
import type { AppConfig } from './src/schema.ts'

type Role = 'client' | 'staff'
const cloud = fileURLToPath(new URL('../../', import.meta.url))
const localUrls = { client: 'http://127.0.0.1:4182', staff: 'http://127.0.0.1:4183' }
const contentTypes: Record<string, string> = {
  '.css': 'text/css', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.txt': 'text/plain', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg',
}

// Each build only gets the shared files and those of its own brand.
function siteAssets(site: Site, role: Role): Plugin {
  const files = new Map<string, string>()
  for (const directory of [...(role === 'staff' ? ['clients/staffclient/assets'] : []), 'integrations/shared', `integrations/${site.id}/assets`]) {
    for (const name of readdirSync(resolve(cloud, directory))) {
      const file = resolve(cloud, directory, name)
      if (name === `theme-${role}.css`) files.set('assets/integration-theme.css', file)
      else if (contentTypes[extname(name)] && !name.startsWith('theme-')) files.set('assets/' + name, file)
    }
  }
  return {
    name: 'helpbox-site-assets',
    config() {
      // These URLs are emitted verbatim by generateBundle, including references in CSS.
      const external = Array.from(files.keys(), name => '/' + name)
      return { build: { rolldownOptions: { external } } }
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = files.get(decodeURIComponent(new URL(request.url || '/', localUrls.client).pathname.slice(1)))
        if (!path) return next()
        response.setHeader('Content-Type', contentTypes[extname(path)])
        response.end(await readFile(path))
      })
    },
    transformIndexHtml(html) {
      const styles = [...(role === 'staff' ? ['integration-layout.css'] : []), 'integration-theme.css']
        .filter(name => files.has('assets/' + name)).map(name => `<link rel="stylesheet" href="/assets/${name}">`)
      return html.replace(/<title>[^<]*<\/title>/, `<title>${site.logo?.alt ?? site.brand} | HelpBox</title>`)
        .replace('</head>', styles.join('') + '</head>')
    },
    async generateBundle() {
      for (const [fileName, path] of files) {
        this.emitFile({ type: 'asset', fileName, source: await readFile(path) })
      }
    },
  }
}

async function toRequest(message: IncomingMessage, origin: string) {
  const chunks: Buffer[] = []
  for await (const chunk of message) chunks.push(chunk)
  return new Request(origin + message.url, {
    method: message.method,
    headers: Object.entries(message.headers).map(([name, value]) => [name, String(value)] as [string, string]),
    ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
  })
}

// During development the site's own Worker answers the API, with the keys in backend/.dev.vars.
function localApi(site: Site, role: Role): Plugin {
  return {
    name: 'helpbox-local-api',
    configureServer(server) {
      const env = parseEnv(readFileSync(resolve(cloud, 'backend/.dev.vars'), 'utf8')) as unknown as Env
      const worker = createSiteWorker({ ...site, urls: localUrls, boxHost: undefined })
      server.middlewares.use(async (request, response, next) => {
        if (!/^\/(token|calls|call-departure|staff-session|documents|manage|waiting-ads|health)(\/|\?|$)/.test(request.url || '')) return next()
        try {
          const answer = await worker.fetch(await toRequest(request, localUrls[role]), env, {} as ExecutionContext)
          response.writeHead(answer.status, Object.fromEntries(answer.headers))
          response.end(Buffer.from(await answer.arrayBuffer()))
        } catch (error) { next(error) }
      })
    },
  }
}

// The regular passenger and staff apps with the settings of one site. The mode picks the app.
export function siteViteConfig(site: Site, directory: string) {
  return defineConfig(({ mode, command }) => {
    const role: Role = mode === 'staff' ? 'staff' : 'client'
    const urls = command === 'serve' ? localUrls : site.urls
    const { roomPrefix, brand, logo, assistanceUrl, waitingLink, labels, recap } = site
    // Staff pages have their own wording.
    const config: AppConfig = { roomPrefix, brand, logo, assistanceUrl, waitingLink, labels: role === 'client' ? labels : undefined, recap }
    return {
      root: resolve(cloud, role === 'client' ? 'clients/webclient' : 'clients/staffclient'),
      publicDir: false,
      build: { outDir: resolve(directory, 'dist', role), emptyOutDir: true },
      plugins: [react(), siteAssets(site, role), localApi(site, role)],
      resolve: { dedupe: ['react', 'react-dom', 'livekit-client', '@livekit/components-react'] },
      define: {
        __HELPBOX_CONFIG__: JSON.stringify(config),
        __HELPBOX_URLS__: JSON.stringify(urls),
        __HELPBOX_SUPABASE__: JSON.stringify({
          url: 'https://yhhvevnliwftpodmcdft.supabase.co',
          publishableKey: 'sb_publishable_Z0l0P1D0H7iSwTK9P7KwcA_66_GzX1e',
        }),
      },
      server: { host: '127.0.0.1', port: Number(new URL(localUrls[role]).port), strictPort: true, fs: { allow: [cloud] } },
    }
  })
}
