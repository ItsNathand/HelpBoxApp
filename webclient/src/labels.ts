import { config } from './config.ts'
import { resolveLabels } from './translations.ts'

const resolved = resolveLabels(navigator.language, config.labels)
document.documentElement.lang = resolved.locale
export const t = resolved.labels
export const locale = resolved.locale
