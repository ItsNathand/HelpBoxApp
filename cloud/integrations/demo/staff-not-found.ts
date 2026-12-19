import { iconPaths } from '../../clients/webclient/src/icon-paths.ts'
import { clientConfig } from './config.ts'

function icon(name: keyof typeof iconPaths, size: number) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`
}

export function callNotFound(request: Request, audience: 'staff' | 'client') {
  const french = /^fr\b/i.test(request.headers.get('Accept-Language') ?? '')
  const title = french ? 'Appel introuvable' : 'Call not found'
  const detail = french
    ? 'L’appel est peut-être terminé ou le lien est incorrect.'
    : 'The call may have ended or the link may be incorrect.'
  const staff = audience === 'staff'
  const back = french ? 'Retour à la file d’attente' : 'Back to call queue'
  const expired = french ? 'ou expiré' : 'or expired'
  const help = french ? 'Centre d’aide' : 'Help center'
  const start = french ? 'Nouvel appel' : 'Start new call'
  const lang = french ? 'fr' : 'en'

  return new Response(request.method === 'HEAD' ? null : `<!doctype html>
<html lang="${french ? 'fr' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${title} · HelpBox</title>
  <link rel="stylesheet" href="/assets/integration-${staff ? 'layout' : 'theme'}.css">
</head>
<body class="call-missing ${staff ? 'missing-staff' : 'missing-client'}">
  <header>Demo<img src="/assets/helpbox-logo.png" width="40" height="40" alt="HelpBox"></header>
  <main>
    ${icon('Call unavailable', 48)}
    ${staff ? `<h1>${title}</h1>
    <p>${detail}</p>
    <a href="/">${icon('Back', 18)}${back}</a>` :
    `<h1>${title}<br>${expired}</h1>
    <a class="missing-help" href="${clientConfig.assistanceUrl[lang]}">
      <span aria-hidden="true">${icon('Help', 26)}</span>
      <span>${help}<small>${clientConfig.labels[lang].generalAssistanceNote}</small></span>
      <span aria-hidden="true">${icon('External link', 22)}</span>
    </a>
    <a class="missing-start" href="/">${start}<span class="home-handset" aria-hidden="true"></span></a>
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
