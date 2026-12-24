import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
const live = process.env.HELPBOX_LIVE_TESTS === '1'
const pairs = [
  { name: 'core', client: 'cloud/clients/webclient/dist', staff: 'cloud/clients/staffclient/dist', backend: 'https://sncf.helpbox.live', prefix: 'helpbox-test-', clientOrigin: 'http://127.0.0.1:4182' },
  { name: 'demo', client: 'cloud/integrations/demo/dist/client', staff: 'cloud/integrations/demo/dist/staff', backend: 'https://demo.helpbox.live', prefix: 'helpbox-demo-', clientOrigin: 'https://demo.helpbox.live' },
  { name: 'sncf', client: 'cloud/integrations/sncf/dist/client', staff: 'cloud/integrations/sncf/dist/staff', backend: 'https://sncf.helpbox.live', prefix: 'helpbox-test-', clientOrigin: 'https://sncf.helpbox.live', clientAlt: 'SNCF' },
  { name: 'via', client: 'cloud/integrations/via/dist/client', staff: 'cloud/integrations/via/dist/staff', backend: 'https://via.helpbox.live', prefix: 'helpbox-via-', clientOrigin: 'https://via.helpbox.live', clientAlt: 'VIA Rail Canada' },
]
const contentTypes = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.ttf': 'font/ttf', '.txt': 'text/plain' }
const servers = []

async function serve(directory, backend) {
  const dist = resolve(root, directory)
  const server = createServer(async (request, response) => {
    try {
      if (request.url === '/token') {
        if (!live) {
          response.writeHead(503, { 'Content-Type': 'application/json' })
          response.end('{"error":"Offline test backend"}')
          return
        }
        let body = ''
        for await (const chunk of request) body += chunk
        const upstream = await fetch(backend + '/token', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
          signal: AbortSignal.timeout(20000),
        })
        response.writeHead(upstream.status, { 'Content-Type': 'application/json' })
        response.end(await upstream.text())
        return
      }
      const pathname = new URL(request.url, 'http://localhost').pathname
      let filename = resolve(dist, '.' + decodeURIComponent(pathname))
      if (!filename.startsWith(dist + sep)) filename = resolve(dist, 'index.html')
      let bytes
      try { bytes = await readFile(filename) }
      catch {
        if (extname(filename)) { response.writeHead(404); response.end(); return }
        filename = resolve(dist, 'index.html')
        bytes = await readFile(filename)
      }
      response.writeHead(200, { 'Content-Type': contentTypes[extname(filename)] || 'application/octet-stream' })
      response.end(bytes)
    } catch (error) {
      response.writeHead(500)
      response.end(error.message)
    }
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  servers.push(server)
  return `http://127.0.0.1:${server.address().port}`
}

const browser = await chromium.launch({ args: [
  '--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
] })

try {
  let demoHomeLayout
  let staffEntryLayout
  let staffLoginLayout
  for (const pair of pairs) {
    const clientBase = await serve(pair.client, pair.backend)
    const staffBase = await serve(pair.staff, pair.backend)
    const context = await browser.newContext({ locale: 'en-US', viewport: { width: 390, height: 844 }, permissions: ['camera', 'microphone'] })
    if (!live) {
      await context.route('**/auth/v1/token?grant_type=password', route => {
        const credentials = route.request().postDataJSON()
        if (credentials.email !== 'root@example.test' || credentials.password !== 'root') {
          return route.fulfill({ status: 400, contentType: 'application/json', body: '{"error":"Invalid test credentials"}' })
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '{"access_token":"offline-browser-test","expires_in":3600}',
        })
      })
      await context.route('**/auth/v1/user', route => route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'agent', email_confirmed_at: '2026-01-01', app_metadata: { staff: true } }),
      }))
    }
    const client = await context.newPage(), staff = await context.newPage()
    const errors = [], assetErrors = []
    for (const page of [client, staff]) {
      page.on('pageerror', error => errors.push(error.message))
      page.on('response', response => {
        if (response.status() >= 400 && !['/token', '/staff-session'].includes(new URL(response.url()).pathname)) assetErrors.push(response.url())
      })
    }
    if (pair.name === 'demo') {
      let signedIn = false
      let away = '0'
      await staff.route('**/staff-session*', route => {
        const method = route.request().method()
        if (method === 'GET') return route.fulfill(signedIn ? { status: 204, headers: { 'X-Staff-Away': away } } : { status: 401 })
        if (method === 'PUT') {
          away = new URL(route.request().url()).searchParams.get('away')
          return route.fulfill({ status: 204 })
        }
        signedIn = true
        assert.equal(route.request().headers().authorization, 'Bearer offline-browser-test')
        return route.fulfill({ status: 204 })
      })
    }
    await client.goto(clientBase)
    await staff.goto(staffBase)
    const entryLayout = await staff.locator('.staff-entry').evaluate(entry => {
      const section = entry.querySelector('section')
      const style = getComputedStyle(section)
      const rect = section.getBoundingClientRect()
      return {
        width: rect.width,
        minHeight: style.minHeight,
        gridTemplateColumns: style.gridTemplateColumns,
        gap: style.gap,
        padding: style.padding,
        borderRadius: style.borderRadius,
      }
    })
    if (pair.name === 'core') staffEntryLayout = entryLayout
    else if (pair.name !== 'demo') assert.deepEqual(entryLayout, staffEntryLayout, `${pair.name}: staff entry layout should match core`)
    if (pair.name === 'demo') {
      for (const selector of ['.home-call-action', '.assistance-action', '.staff-entry section button', '.desk-support']) {
        const page = selector.startsWith('.staff') || selector === '.desk-support' ? staff : client
        const shadow = await page.locator(selector).evaluate(el => getComputedStyle(el).boxShadow)
        assert.equal(shadow.match(/inset/g)?.length, 2, selector)
        const control = page.locator(selector)
        await control.hover()
        await page.mouse.down()
        assert.equal(await control.evaluate(el => getComputedStyle(el).boxShadow), 'none', selector)
        await page.mouse.move(1, 1)
        await page.mouse.up()
        await control.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)))
        assert.equal(await control.evaluate(el => getComputedStyle(el).boxShadow), shadow, selector)
      }
    }
    const entryButton = await staff.locator('.staff-entry button').evaluate(button => {
      const style = getComputedStyle(button)
      return { backgroundImage: style.backgroundImage, color: style.color }
    })
    if (pair.name === 'sncf') {
      assert.match(entryButton.backgroundImage, /16, 9, 194/, 'SNCF staff entry should retain its blue palette')
    }
    if (pair.name === 'via') {
      assert.match(entryButton.backgroundImage, /255, 219, 66/, 'VIA staff entry should retain its yellow palette')
      assert.equal(entryButton.color, 'rgb(36, 35, 31)')
    }
    if (pair.name !== 'core') {
      const homeLayout = await client.locator('.home-call-action').evaluate(button => {
        const action = getComputedStyle(button)
        const app = getComputedStyle(document.querySelector('.app'))
        return {
          appMaxWidth: app.maxWidth,
          direction: action.flexDirection,
          alignItems: action.alignItems,
          justifyContent: action.justifyContent,
          gap: action.gap,
          padding: action.padding,
          borderRadius: action.borderRadius,
          minHeight: action.minHeight,
        }
      })
      if (pair.name === 'demo') demoHomeLayout = homeLayout
      else assert.deepEqual(homeLayout, demoHomeLayout, `${pair.name}: home layout should match Demo`)
    }
    if (!live) {
      if (pair.name === 'demo') {
        const waitingRoom = pair.prefix + crypto.randomUUID()
        await staff.route('**/calls', route => route.fulfill({ json: {
          calls: [{ room: waitingRoom, joinedAt: Date.now() - 15000 }],
        } }))
      }
    }
    await staff.getByRole('button', { name: 'Staff login' }).click()
    const loginLayout = await staff.locator('.desk-login-card').evaluate(card => {
      const style = getComputedStyle(card)
      const rect = card.getBoundingClientRect()
      const input = card.querySelector('input')
      return {
        width: rect.width,
        minHeight: style.minHeight,
        padding: style.padding,
        borderRadius: style.borderRadius,
        inputHeight: input.getBoundingClientRect().height,
      }
    })
    if (pair.name === 'core') staffLoginLayout = loginLayout
    else if (pair.name !== 'demo') assert.deepEqual(loginLayout, staffLoginLayout, `${pair.name}: staff login layout should match core`)
    await staff.locator('.desk-login-card .desk-back').click()
    await staff.locator('.staff-entry').waitFor()
    await staff.getByRole('button', { name: 'Staff login' }).click()
    if (!live) {
      await staff.getByLabel('Email address').fill('root@example.test')
      await staff.getByLabel('Password').fill('root')
      await staff.getByRole('button', { name: 'Sign in' }).click()
    }
    if (pair.name === 'demo') {
      await staff.getByRole('heading', { name: 'Answer calls' }).waitFor()
      if (!live) {
        await staff.locator('.waiting-calls button').waitFor()
        assert.equal(await staff.evaluate(() => sessionStorage.getItem('helpbox.staff.access-token')), null)
        await staff.getByRole('switch').click()
        await staff.getByRole('button', { name: 'Set available' }).click()
        assert.equal(await staff.locator('#queue input').count(), 0)
      }
    } else {
      await staff.getByRole('heading', { name: 'Ready to help.' }).waitFor()
      await staff.getByRole('heading', { name: 'Join a client call' }).waitFor()
      assert.equal(await staff.locator('.agent-space-nav a').count(), 3)
      assert.ok(await staff.getByRole('button', { name: 'Join client call' }).isDisabled())
    }
    if (pair.name === 'core') {
      assert.equal(await client.locator('.integration-logo').count(), 0)
      assert.equal(await client.locator('.assistance-action').count(), 0)
    } else if (pair.clientAlt) {
      await client.getByAltText(pair.clientAlt, { exact: true }).waitFor()
    }
    for (const page of [client, staff]) {
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 844 })
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${pair.name}: overflow at ${width}px`)
      }
      await page.setViewportSize({ width: 390, height: 844 })
    }
    if (pair.name !== 'demo') {
      await staff.locator('.agent-join input').fill('invalid')
      await staff.locator('.agent-join button[type=submit], .agent-join button:not([type])').first().click()
      await staff.getByText('Check the room code and try again.', { exact: true }).waitFor()
    }
    await client.getByRole('button', { name: 'Call an agent', exact: true }).click()

    if (live && pair.name === 'demo') {
      await client.locator('.client-call-screen').waitFor()
      const suffix = new URL(client.url()).pathname.slice(-6).toUpperCase()
      await staff.getByRole('button', { name: 'Answer Call ' + suffix }).click()
      await staff.locator('.desk-state[data-connected=true]').waitFor()
      await staff.locator('.desk-end').click()
      await staff.getByRole('dialog').getByRole('button', { name: 'End call' }).click()
      await staff.locator('#queue').waitFor()
      await client.locator('.call-ended').waitFor()
    } else if (live) {
      await client.getByText('Waiting for your agent', { exact: true }).first().waitFor({ timeout: 30000 })
      const callPath = new URL(client.url()).pathname
      assert.match(callPath, /^\/call\//)
      if (pair.name === 'sncf') await client.locator('.waiting-ad').waitFor()
      if (pair.name === 'via') await client.locator('.integration-waiting a').waitFor()
      if (await client.locator('.client-invite summary').count()) await client.locator('.client-invite summary').click()
      await client.getByRole('button', { name: 'Copy link', exact: true }).click()
      await staff.goto(staffBase + callPath)
      assert.ok((await staff.locator('.agent-join input').inputValue()).startsWith(pair.prefix))
      await staff.getByRole('button', { name: 'Join client call' }).click()
      await client.getByText('You’re connected.', { exact: true }).first().waitFor({ timeout: 30000 })
      await staff.getByText('You’re connected.', { exact: true }).waitFor({ timeout: 30000 })
      assert.equal(await staff.locator('.invite-link input').inputValue(), pair.clientOrigin + callPath)
      await staff.getByRole('button', { name: 'Turn camera on', exact: true }).click()
      await client.waitForFunction(() => document.querySelector('.remote-video')?.videoWidth > 0, { timeout: 30000 })
      await staff.getByRole('button', { name: 'Turn mic on', exact: true }).click()
      await staff.getByRole('button', { name: 'Mute mic', exact: true }).waitFor()
      await staff.getByRole('button', { name: 'Leave call', exact: true }).click()
      await staff.getByRole('heading', { name: 'Ready to help.' }).waitFor()
      await client.getByRole('button', { name: 'Leave call', exact: true }).click()
      await client.getByText('Call ended. We’re here when you need us.', { exact: true }).waitFor()
      assert.equal(new URL(client.url()).pathname, '/')
    } else {
      await client.getByText('Could not connect. Please try again.', { exact: true }).waitFor()
      assert.ok(await client.getByRole('button', { name: 'Call an agent', exact: true }).isEnabled())
    }
    assert.deepEqual(errors, [], pair.name + ': page errors')
    assert.deepEqual(assetErrors, [], pair.name + ': missing assets')
    await context.close()

    for (const locale of ['fr-FR', 'pl-PL', 'es-ES', 'de-DE']) {
      const localized = await browser.newContext({ locale })
      const page = await localized.newPage()
      await page.goto(clientBase)
      if (pair.name === 'demo') await page.waitForURL(url => new URL(url).pathname === '/' + locale.slice(0, 2))
      await page.locator('.home-call-action').waitFor()
      assert.equal(await page.locator('html').getAttribute('lang'), locale.slice(0, 2))
      if (pair.name === 'demo') {
        assert.equal(new URL(page.url()).pathname, '/' + locale.slice(0, 2))
        assert.equal(await page.locator('.demo-language, .demo-info select').count(), 0)
      }
      await localized.close()
    }
    console.log(`PASS ${pair.name}: layout, assets, translations, validation${live ? ', real LiveKit video/audio controls, invitations, leave' : ', backend error recovery'}`)
  }
} finally {
  await browser.close()
  for (const server of servers) { server.closeAllConnections(); server.close() }
}
