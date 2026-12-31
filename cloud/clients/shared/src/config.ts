import type { AppConfig, LocalizedUrl } from './schema.ts'
import { preferredLanguage, withLanguagePrefix } from './language.ts'
import { defaultRoomPrefix } from './rooms.ts'
import { resolveLabels } from './translations.ts'

declare const __HELPBOX_CONFIG__: Partial<AppConfig>

export const config: AppConfig = {
  brand: 'HelpBox', roomPrefix: defaultRoomPrefix,
  ...__HELPBOX_CONFIG__,
}
export function localizedUrl(urls: LocalizedUrl) {
  const locale = resolveLabels(preferredLanguage()).locale
  const url = urls[locale] || urls.en
  return config.demoClient && url.startsWith('/') ? withLanguagePrefix(url) : url
}
