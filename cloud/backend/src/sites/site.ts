import type { AppConfig, AppUrls } from '../../../clients/shared/src/schema.ts'

export interface Site {
  id: 'demo' | 'sncf' | 'via'
  roomPrefix: string
  urls: AppUrls
  client: Partial<AppConfig> & Required<Pick<AppConfig, 'assistanceUrl'>>
  // Physical boxes create their calls here.
  boxHost?: string
}
