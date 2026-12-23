import { config } from './config.ts'
import { languageFromPath, preferredLanguage, stripLanguagePrefix, withLanguagePrefix } from './language.ts'
import { resolveLabels } from './translations.ts'

const pathLanguage = languageFromPath()
const resolved = resolveLabels(pathLanguage || preferredLanguage(), config.labels)
document.documentElement.lang = resolved.locale
if (config.demoClient && !pathLanguage && resolved.locale !== 'en') {
  const target = withLanguagePrefix(stripLanguagePrefix(location.pathname), resolved.locale)
  if (location.pathname !== target) location.replace(target + location.search + location.hash)
}
export const t = resolved.labels
export const locale = resolved.locale
