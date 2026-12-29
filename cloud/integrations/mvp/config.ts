import type { AppUrls } from '../../clients/webclient/src/schema.ts'
import type { Site } from '../site.ts'
import { clientConfig, site as demo } from '../demo/config.ts'

export { clientConfig }

// The Demo customer app on its own address. Demo agents answer its calls.
export const urls: AppUrls = {
  client: 'https://mvp.helpbox.live',
  staff: demo.urls.staff,
}

export const site: Site = { ...demo, urls, boxHost: undefined }
