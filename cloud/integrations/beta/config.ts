import type { AppUrls } from '../../clients/shared/src/schema.ts'
import type { Site } from '../../backend/src/sites/site.ts'
import { clientConfig as demoClient, site as demo, staffConfig as demoStaff } from '../demo/config.ts'

// Demo with the features being tried out. Both sites share one call queue.
export const clientConfig = { ...demoClient, brand: 'Beta' }
export const staffConfig = { ...demoStaff, brand: 'Beta' }

export const urls: AppUrls = {
  client: 'https://beta.helpbox.live',
  staff: 'https://staff.beta.helpbox.live',
}

export const site: Site = { ...demo, urls, client: clientConfig, boxHost: undefined }
