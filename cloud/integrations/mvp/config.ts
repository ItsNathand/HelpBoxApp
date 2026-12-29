import type { AppUrls } from '../../clients/webclient/src/schema.ts'
import type { Site } from '../site.ts'
import { clientConfig, site as demo, staffConfig } from '../demo/config.ts'

export { clientConfig, staffConfig }

// The Demo apps on their own addresses. Both sites share one call queue.
export const urls: AppUrls = {
  client: 'https://mvp.helpbox.live',
  staff: 'https://staff.mvp.helpbox.live',
}

export const site: Site = { ...demo, urls, boxHost: undefined }
