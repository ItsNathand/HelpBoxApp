import { iconPaths } from '../shared/icon-paths.ts'
import { languageFromPath, pickLanguage, withLanguagePrefix } from '../clients/webclient/src/language.ts'
import type { Site } from './site.ts'

function icon(name: keyof typeof iconPaths, size: number) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`
}

const copy = {
  en: {
    title: 'Call not found', detail: 'The call may have ended or the link may be incorrect.',
    back: 'Back to call queue', expired: 'or expired', help: 'Help center', start: 'Start new call',
    about: 'About', accessibility: 'Accessibility', terms: 'Terms and conditions', logout: 'Sign out', available: 'Available', unavailable: 'Unavailable',
  },
  fr: {
    title: 'Appel introuvable', detail: 'L’appel est peut-être terminé ou le lien est peut-être incorrect.',
    back: 'Retour à la file d’attente', expired: 'ou expiré', help: 'Centre d’aide', start: 'Démarrer un nouvel appel',
    about: 'À propos', accessibility: 'Accessibilité', terms: 'Conditions générales', logout: 'Déconnexion', available: 'Disponible', unavailable: 'Indisponible',
  },
  es: {
    title: 'Llamada no encontrada', detail: 'La llamada puede haber terminado o el enlace puede ser incorrecto.',
    back: 'Volver a la cola de llamadas', expired: 'o caducada', help: 'Centro de ayuda', start: 'Iniciar una llamada nueva',
    about: 'Acerca de', accessibility: 'Accesibilidad', terms: 'Términos y condiciones', logout: 'Cerrar sesión', available: 'Disponible', unavailable: 'No disponible',
  },
  de: {
    title: 'Anruf nicht gefunden', detail: 'Der Anruf ist vielleicht beendet oder der Link ist falsch.',
    back: 'Zurück zur Anrufwarteschlange', expired: 'oder abgelaufen', help: 'Hilfezentrum', start: 'Neuen Anruf starten',
    about: 'Über uns', accessibility: 'Barrierefreiheit', terms: 'Nutzungsbedingungen', logout: 'Abmelden', available: 'Verfügbar', unavailable: 'Abwesend',
  },
  pl: {
    title: 'Nie znaleziono połączenia', detail: 'Połączenie mogło się zakończyć lub link jest nieprawidłowy.',
    back: 'Wróć do kolejki połączeń', expired: 'lub wygasło', help: 'Centrum pomocy', start: 'Rozpocznij nowe połączenie',
    about: 'O nas', accessibility: 'Dostępność', terms: 'Regulamin', logout: 'Wyloguj się', available: 'Dostępny', unavailable: 'Niedostępny',
  },
} as const

export function callNotFound(site: Site, request: Request, audience: 'staff' | 'client') {
  const pathLanguage = audience === 'client' ? languageFromPath(new URL(request.url).pathname) : ''
  const lang = pathLanguage || pickLanguage((request.headers.get('Accept-Language') ?? '').split(','))
  const text = copy[lang as keyof typeof copy] ?? copy.en
  const staff = audience === 'staff'
  const { client } = site
  const brand = client.logo ? `<img class="integration-logo" src="${client.logo.src}" alt="${client.logo.alt}">` : client.brand
  const helpPath = client.assistanceUrl[lang as keyof typeof client.assistanceUrl] ?? client.assistanceUrl.en
  const helpUrl = pathLanguage && helpPath.startsWith('/') ? withLanguagePrefix(helpPath, pathLanguage) : helpPath
  const homeUrl = pathLanguage ? withLanguagePrefix('/', pathLanguage) : '/'
  const infoPath = client.refined ? '/accessibility' : '/about'
  const infoUrl = pathLanguage ? withLanguagePrefix(infoPath, pathLanguage) : infoPath
  const termsUrl = pathLanguage ? withLanguagePrefix('/terms', pathLanguage) : '/terms'
  const helpNote = client.labels?.[lang]?.generalAssistanceNote ?? client.labels?.en?.generalAssistanceNote ?? ''

  return new Response(request.method === 'HEAD' ? null : `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${client.logo?.alt ?? client.brand} | HelpBox</title>
  ${staff ? '<link rel="stylesheet" href="/assets/integration-layout.css">' : ''}
  ${staff && site.id === 'demo' ? '' : '<link rel="stylesheet" href="/assets/integration-theme.css">'}
</head>
<body class="call-missing ${staff ? 'missing-staff' : 'missing-client'}">
  <header>${brand}<a class="missing-logo" href="${homeUrl}"><img src="/assets/helpbox-logo.png" width="40" height="40" alt="HelpBox"></a>
    ${staff ? `<div class="desk-bar">
      <span class="desk-name" hidden></span>
      <button class="desk-switch" type="button" role="switch" aria-checked="true" hidden><span>${text.available}</span><i></i></button>
      <button class="desk-logout" type="button" title="${text.logout}" aria-label="${text.logout}">${icon('Log out', 24)}</button></div>` : `<div class="demo-info">
      <a href="${infoUrl}">${client.refined ? text.accessibility : text.about}</a>
      <a href="${termsUrl}">${text.terms}</a>
    </div>`}
  </header>
  <main>
    ${icon('Call unavailable', 48)}
    ${staff ? `<h1>${text.title}</h1>
    <p>${text.detail}</p>
    <a href="/">${icon('Back', 18)}${text.back}</a>
    <script>
      const status = document.querySelector('.desk-switch')
      let saving = false
      let change = 0
      function showStatus(away) {
        status.setAttribute('aria-checked', String(!away))
        status.firstChild.textContent = away ? '${text.unavailable}' : '${text.available}'
        status.hidden = false
      }
      async function check() {
        const before = change
        const response = !saving && await fetch('/staff-session', { cache: 'no-store' }).catch(() => null)
        if (response && response.ok && !saving && before === change) {
          const label = document.querySelector('.desk-name')
          label.textContent = label.title = decodeURIComponent(response.headers.get('X-Staff-Name') || '')
          label.hidden = !label.textContent
          showStatus(response.headers.get('X-Staff-Away') === '1')
        }
      }
      async function poll() {
        await check()
        setTimeout(poll, document.hidden ? 5000 : 2000)
      }
      poll()
      status.addEventListener('click', async () => {
        const away = status.getAttribute('aria-checked') === 'true'
        saving = status.disabled = true
        const response = await fetch('/staff-session?away=' + (away ? '1' : '0'), { method: 'PUT' }).catch(() => null)
        change++
        if (response && response.ok) showStatus(away)
        saving = status.disabled = false
      })
      document.querySelector('.desk-logout').addEventListener('click', async event => {
        const button = event.currentTarget
        button.disabled = true
        const response = await fetch('/staff-session', { method: 'DELETE' }).catch(() => null)
        if (response && response.ok) location.replace('/')
        else button.disabled = false
      })
    </script>` :
    `<h1>${text.title}<br>${text.expired}</h1>
    <a class="missing-help" href="${helpUrl}">
      <span aria-hidden="true">${icon('Help', 26)}</span>
      <span>${text.help}<small>${helpNote}</small></span>
      <span aria-hidden="true">${icon('External link', 22)}</span>
    </a>
    <a class="missing-start" href="${homeUrl}">${text.start}<span class="home-handset" aria-hidden="true"></span></a>
    <script>
      document.querySelector('.missing-start').addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        try { sessionStorage.setItem('helpbox:new-call', String(Date.now() + 30000)) } catch {}
      })
    </script>`}
  </main>
</body>
</html>`, {
    status: 404,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'Vary': 'Accept-Language',
    },
  })
}
