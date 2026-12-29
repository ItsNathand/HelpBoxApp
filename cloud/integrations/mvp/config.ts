import type { AppUrls } from '../../clients/webclient/src/schema.ts'
import type { Site } from '../site.ts'
import { clientConfig as demoClient, site as demo, staffConfig } from '../demo/config.ts'

export { staffConfig }

// MVP keeps the design it launched with. Demo's redesign does not apply here.
export const clientConfig = { ...demoClient, refined: false, sample: undefined }

// The Demo apps on their own addresses. Both sites share one call queue.
export const urls: AppUrls = {
  client: 'https://mvp.helpbox.live',
  staff: 'https://staff.mvp.helpbox.live',
}

export const site: Site = { ...demo, urls, client: clientConfig, boxHost: undefined }
