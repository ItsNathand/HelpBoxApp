export interface AppConfig {
  brand: string
  logo?: { src: string; alt: string }
  roomPrefix: string
  assistanceUrl?: { en: string; fr: string }
  waitingImage?: string
  waitingLink?: { en: string; fr: string }
  documentReminder?: boolean
  labels?: Record<string, Record<string, string>>
}

export const config: AppConfig = {
  brand: 'HelpBox', roomPrefix: 'helpbox-test-',
  ...JSON.parse(import.meta.env.VITE_HELPBOX_CONFIG || '{}'),
}
export function localizedUrl(urls: { en: string; fr: string }) {
  return navigator.language.toLowerCase().startsWith('fr') ? urls.fr : urls.en
}
