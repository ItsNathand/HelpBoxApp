import type { Site } from '../../backend/src/sites/site.ts'
import { site as demo } from '../demo/config.ts'

// Demo with the features being tried out. Both sites share one call queue.
export const site: Site = {
  ...demo,
  brand: 'Beta',
  urls: { client: 'https://beta.helpbox.live', staff: 'https://staff.beta.helpbox.live' },
  boxHost: undefined,
  recap: true,
}
