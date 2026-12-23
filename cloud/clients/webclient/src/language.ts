const urlLanguage = /^\/(fr|es|de|pl)(?=\/|$)/

export function languageFromPath(pathname = typeof location === 'undefined' ? '/' : location.pathname) {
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

export function preferredLanguage() {
  return languageFromPath() || navigator.language
}
