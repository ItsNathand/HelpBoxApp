import { createIntegrationWorker } from '../worker.ts'
import { roomPrefix } from './config.ts'

export default createIntegrationWorker(roomPrefix)
