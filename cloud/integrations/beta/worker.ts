import { createSiteWorker } from '../../backend/src/sites/site-worker.ts'
import { site } from './config.ts'

export default createSiteWorker(site)
