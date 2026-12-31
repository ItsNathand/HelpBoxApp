import type { AppConfig, AppUrls, LocalizedUrl } from './schema.ts'
import { preferredLanguage, withLanguagePrefix } from './language.ts'
import { createRoomCodec } from './rooms.ts'
import { resolveLabels } from './translations.ts'

declare const __HELPBOX_CONFIG__: AppConfig
declare const __HELPBOX_URLS__: AppUrls

export const config = __HELPBOX_CONFIG__
export const urls = __HELPBOX_URLS__
export const rooms = createRoomCodec(config.roomPrefix)

export function localizedUrl(links: LocalizedUrl) {
  const url = links[resolveLabels(preferredLanguage()).locale] || links.en
  return url.startsWith('/') ? withLanguagePrefix(url) : url
}
