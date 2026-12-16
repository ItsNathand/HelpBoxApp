import { frontendConfig } from '../../../frontend/vite.ts'
import { config, urls } from './config.ts'
export default frontendConfig('client', config, urls)
