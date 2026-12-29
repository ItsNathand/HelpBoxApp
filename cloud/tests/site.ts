import type { Site } from '../integrations/site.ts'

// Every site shares these tests. SITE picks one: see every-site.mjs.
export const sites = ['demo', 'sncf', 'via', 'mvp']
const id = process.env.SITE || 'demo'
if (!sites.includes(id)) throw new Error('Unknown site ' + id)

export const site: Site = (await import(`../integrations/${id}/config.ts`)).site
export const worker: ReturnType<typeof import('../integrations/site-worker.ts').createSiteWorker>
  = (await import(`../integrations/${id}/worker.ts`)).default
export const { urls, roomPrefix } = site
export const title = (site.client.logo?.alt ?? site.client.brand) + ' | HelpBox'
export const dist = (app = '') => new URL(`../integrations/${id}/dist/${app}`, import.meta.url)
// Demo came first, so its ads sit at the top of the bucket. MVP shows the same ones.
export const adsFolder = '/storage/v1/object/demo-ads/' + (site.id === 'demo' ? '' : site.id + '/')
