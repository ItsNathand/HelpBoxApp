import { frontendConfig } from '../../../shared/frontend/vite.ts'
import { config } from './config.ts'
import { urls } from '../config.ts'

export default frontendConfig('client', config, urls)
