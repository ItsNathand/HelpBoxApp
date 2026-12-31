import { mount } from '../shared/src/mount.tsx'
import './src/client.css'
import App from './src/App.tsx'
import { urls } from '../shared/src/config.ts'
import { languageFromPath, preferredLanguage, stripLanguagePrefix, withLanguagePrefix } from '../shared/src/language.ts'
import { readEmailLink } from '../shared/src/supabase-auth.ts'

// The server usually redirects first. This covers addresses it leaves alone.
const language = preferredLanguage()
const target = languageFromPath() || language === 'en' ? location.pathname
  : withLanguagePrefix(stripLanguagePrefix(location.pathname), language)

// Supabase opens its Site URL, this caller site, for invitations sent from its dashboard.
// They are for staff, so pass them on. The part after # never reaches a server.
if (readEmailLink(location.hash)) location.replace(urls.staff + '/' + location.hash)
else {
  if (location.pathname !== target) location.replace(target + location.search + location.hash)
  mount(App)
}
