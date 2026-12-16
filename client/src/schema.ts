import type { LabelOverrides } from './translations.ts'

export interface LocalizedUrl { en: string; fr: string }
export interface AppUrls { client: string; staff: string }

export interface AppConfig {
  brand: string
  showBrandName?: boolean
  logo?: { src: string; alt: string }
  roomPrefix: string
  assistanceUrl?: LocalizedUrl
  waitingImage?: string
  waitingLink?: LocalizedUrl
  callLayout?: 'standard' | 'document'
  avatarText?: string
  waitTimeFormat?: 'clock' | 'minutes'
  collapsibleInvite?: boolean
  documentReminder?: boolean
  labels?: LabelOverrides
}
