import { siteViteConfig } from '../../clients/shared/vite.ts'
import { site } from './config.ts'

export default siteViteConfig(site, import.meta.dirname)
