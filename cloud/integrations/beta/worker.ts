import { createSiteWorker } from '../../backend/src/sites/site-worker.ts'
import { site } from './config.ts'

// Demo's scheduled job already closes these calls: both sites share a room prefix.
export default { fetch: createSiteWorker(site).fetch }
