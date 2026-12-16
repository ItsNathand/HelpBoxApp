import type { AppConfig, LocalizedUrl } from './schema.ts'
import { defaultRoomPrefix } from '../protocol/rooms.ts'

declare const __HELPBOX_CONFIG__: Partial<AppConfig>

export const config: AppConfig = {
  brand: 'HelpBox', roomPrefix: defaultRoomPrefix,
  ...__HELPBOX_CONFIG__,
}
export function localizedUrl(urls: LocalizedUrl) {
  return navigator.language.toLowerCase().startsWith('fr') ? urls.fr : urls.en
}
