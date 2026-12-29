import type { LabelOverrides, Locale } from './translations.ts'

export interface LocalizedUrl { en: string; fr: string; es?: string; de?: string; pl?: string }
export interface AppUrls { client: string; staff: string }

export interface AppConfig {
  brand: string
  showBrandName?: boolean
  logo?: { src: string; alt: string }
  roomPrefix: string
  assistanceUrl?: LocalizedUrl
  connectionChime?: boolean
  // Penpot "Client · Refined". MVP keeps the earlier design.
  refined?: boolean
  // Placeholder content for the demo. Real services leave this out.
  sample?: { waitMinutes: number }
  demoStaff?: boolean
  demoClient?: boolean
  waitingImage?: string
  waitingAds?: { src: string; alt: Record<Locale, string> }[]
  waitingLink?: LocalizedUrl
  callLayout?: 'standard' | 'document'
  avatarText?: string
  waitTimeFormat?: 'clock' | 'minutes'
  collapsibleInvite?: boolean
  documentReminder?: boolean
  labels?: LabelOverrides
}
