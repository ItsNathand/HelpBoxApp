export function callNotFound(request: Request, audience: 'staff' | 'client') {
  const french = /^fr\b/i.test(request.headers.get('Accept-Language') ?? '')
  const title = french ? 'Appel introuvable' : 'Call not found'
  const detail = french
    ? 'L’appel est peut-être terminé ou le lien est incorrect.'
    : 'The call may have ended or the link may be incorrect.'
  const back = audience === 'staff'
    ? french ? 'Retour à la file d’attente' : 'Back to call queue'
    : french ? 'Retour à l’accueil' : 'Back to home'

  return new Response(request.method === 'HEAD' ? null : `<!doctype html>
<html lang="${french ? 'fr' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${title} · HelpBox</title>
  <link rel="stylesheet" href="/assets/integration-layout.css">
</head>
<body class="call-missing">
  <header>Demo<img src="/assets/helpbox-logo.png" width="40" height="40" alt="HelpBox"></header>
  <main>
    <svg aria-hidden="true" width="208" height="96" viewBox="0 0 208 96">
      <path d="M6 45v6m10-15v24m10-32v40m10-29v18m10-13v8m116-8v8m10-13v18m10-29v40m10-32v24m10-15v6"
        stroke="#adc4ff" stroke-width="4" stroke-linecap="round"/>
      <circle cx="104" cy="48" r="44" fill="#e9efff"/>
      <path d="M85 58q-4 0-3-5c2-16 42-16 44 0q1 5-3 5h-7q-3 0-3-3v-4q-9-3-18 0v4q0 3-3 3Z" fill="#244fc9"/>
      <circle cx="136" cy="76" r="16" fill="#ffcf73" stroke="white" stroke-width="4"/>
      <rect x="129" y="74" width="14" height="4" rx="2" fill="#704100"/>
    </svg>
    <h1>${title}</h1>
    <p>${detail}</p>
    <a href="/"><span aria-hidden="true">←</span>${back}</a>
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
