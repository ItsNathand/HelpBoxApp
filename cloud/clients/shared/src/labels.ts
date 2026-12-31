import { config } from './config.ts'
import { preferredLanguage } from './language.ts'
import { resolveLabels } from './translations.ts'

const resolved = resolveLabels(preferredLanguage(), config.labels)
document.documentElement.lang = resolved.locale
export const t = resolved.labels
export const locale = resolved.locale
