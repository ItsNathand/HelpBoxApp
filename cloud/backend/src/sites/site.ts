import type { AppConfig, AppUrls, WaitingAd } from '../../../clients/shared/src/schema.ts'

// Everything that makes one site different from another.
export interface Site extends AppConfig {
  id: 'demo' | 'sncf' | 'via'
  urls: AppUrls
  // Shown until SuperStaff change the ads in Manage Ads.
  waitingAds?: WaitingAd[]
  // Physical boxes create their calls here.
  boxHost?: string
}
