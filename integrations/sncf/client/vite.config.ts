import { frontendConfig } from '../../../client/vite.ts'
import { config } from './config.ts'
import { urls } from '../config.ts'

export default frontendConfig('client', config, urls)
