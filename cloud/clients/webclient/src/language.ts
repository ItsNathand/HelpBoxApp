const urlLanguage = /^\/(fr|es|de|pl)(?=\/|$)/

export function languageFromPath(pathname = (globalThis as { location?: { pathname: string } }).location?.pathname ?? '/') {
  return pathname.match(urlLanguage)?.[1] ?? ''
}

export function stripLanguagePrefix(pathname: string) {
  const stripped = pathname.replace(urlLanguage, '')
  return stripped || '/'
}

export function withLanguagePrefix(path: string, language = languageFromPath()) {
  const logical = path.startsWith('/') ? path : '/' + path
  if (!language) return logical
  return logical === '/' ? '/' + language : '/' + language + logical
}

// People list their languages in order. Use the first one the app is written in.
export function pickLanguage(tags: readonly string[], supported = ['en', 'fr', 'es', 'de', 'pl']) {
  return tags.map(tag => tag.trim().toLowerCase().split(/[-;]/)[0]).find(code => supported.includes(code)) ?? 'en'
}

export function preferredLanguage() {
  return languageFromPath() || pickLanguage(navigator.languages ?? [navigator.language])
}
