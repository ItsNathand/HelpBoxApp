import type { LabelOverrides, Locale } from './translations.ts'

export interface LocalizedUrl { en: string; fr: string; es?: string; de?: string; pl?: string }
export interface AppUrls { client: string; staff: string }
export interface WaitingAd { src: string; alt: Record<Locale, string> }

// The settings both apps receive when they are built.
export interface AppConfig {
  roomPrefix: string
  // A site shows its logo, or its name when it has none.
  brand?: string
  logo?: { src: string; alt: string }
  assistanceUrl: LocalizedUrl
  waitingLink?: LocalizedUrl
  labels?: LabelOverrides
  // The agent can write the passenger a recap, shown when the call ends.
  recap?: boolean
}
