import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

test('demo invitations join directly and retry the same room after refresh', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const id = crypto.randomUUID()
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } })
    const rooms = []
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') {
        const body = route.request().postDataJSON()
        assert.equal(body.answer, undefined)
        rooms.push(body.room_name)
        if (rooms.length === 1) return route.fulfill({ status: 503 })
        return route.fulfill({ json: {
          room_name: body.room_name, elapsedMs: 125_000, participant_token: 'test-token', server_url: 'wss://signal.test',
        } })
      }
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin + '/call/' + id)
    await page.getByText('Could not connect. Please try again.', { exact: true }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Ready to join?' }).count(), 0)
    assert.equal(await page.getByRole('button', { name: 'Join the call' }).count(), 0)
    assert.ok(await page.getByRole('button', { name: 'Try again' }).isVisible())
    assert.equal(page.url(), origin + '/call/' + id)
    await page.getByRole('button', { name: 'Try again' }).click()
    const leave = page.getByRole('button', { name: 'Leave call', exact: true })
    await leave.waitFor()
    page.once('dialog', dialog => dialog.accept())
    await page.reload()
    await leave.waitFor()
    assert.match(await page.getByRole('timer').innerText(), /2:0[5-9]/)
    assert.deepEqual(rooms, Array(3).fill('helpbox-demo-' + id))
    assert.equal(page.url(), origin + '/call/' + id)
  } finally {
    await browser.close()
  }
})

test('leaving a demo call shows the completion screen until the caller returns home', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.clock.install()
    // Keep signaling pending so leaving the call requires no live room.
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: 'helpbox-demo-' + crypto.randomUUID(),
        participant_token: 'test-token',
        server_url: 'wss://signal.test',
      } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    // Penpot Client frames at 393 × 852.
    const checkSize = async (selector, width, height) => {
      const size = await page.locator(selector).evaluate(el => [el.offsetWidth, el.offsetHeight])
      assert.deepEqual(size, [width, height], selector)
    }
    await page.goto(origin)
    await checkSize('.assistance-action', 337, 94)
    await checkSize('.home-call-action', 337, 111)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).click()
    assert.equal(await page.title(), 'Demo | HelpBox')
    const fill = selector => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundColor)
    const ink = selector => page.locator(selector).evaluate(el => getComputedStyle(el).color)
    const ad = page.locator('.waiting-promo')
    await ad.waitFor({ state: 'attached' })
    assert.equal(await ad.getAttribute('data-revealed'), 'false')
    await page.clock.fastForward(2500)
    assert.equal(await ad.getAttribute('data-revealed'), 'false')
    await page.clock.fastForward(600)
    await ad.waitFor({ state: 'visible' })
    assert.equal(await ad.getAttribute('data-revealed'), 'true')
    await checkSize('.camera-preview', 158, 152)
    await checkSize('.switch-camera', 149, 54)
    await checkSize('.combined-attachment', 149, 88)
    await checkSize('.standalone-leave', 337, 54)
    assert.equal(await fill('.camera-panel'), 'rgb(255, 255, 255)')
    for (const selector of ['.combined-attachment', '.switch-camera', '.standalone-leave']) {
      const shadow = await page.locator(selector).evaluate(el => getComputedStyle(el).boxShadow)
      assert.equal(shadow.match(/inset/g)?.length, 2, selector)
    }
    for (const selector of ['.combined-attachment', '.switch-camera']) {
      assert.equal(await fill(selector), 'rgb(244, 246, 251)')
    }
    assert.equal(await ink('.switch-camera svg'), 'rgb(36, 69, 216)')
    assert.equal(await ink('.switch-camera'), 'rgb(21, 27, 52)')
    // Upload while signaling is still pending, before any agent can join.
    const uploads = []
    await page.route(origin + '/documents', route => {
      uploads.push(route.request())
      return route.fulfill({ status: uploads.length === 1 ? 503 : 201 })
    })
    const picker = page.locator('.combined-attachment input')
    const pdf = { name: 'réservation.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') }
    await picker.setInputFiles(pdf)
    await page.getByText('Upload failed. Try again.').waitFor()
    await picker.setInputFiles(pdf)
    await page.getByText(pdf.name).waitFor()
    assert.equal(uploads.length, 2)
    assert.equal(uploads[1].headers().authorization, 'Bearer test-token')
    assert.equal(decodeURIComponent(uploads[1].headers()['x-file-name']), pdf.name)
    assert.deepEqual(uploads[1].postDataBuffer(), pdf.buffer)
    assert.equal(await page.locator('dialog[open]').count(), 0)
    assert.ok(await page.locator('.standalone-leave').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
    await page.getByRole('button', { name: 'Leave call', exact: true }).click()
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
    assert.equal(await page.locator('.complete-icon circle').evaluate(circle => getComputedStyle(circle).strokeDasharray), 'none')
    assert.equal(await fill('.assistance-action'), 'rgb(244, 246, 251)')
    await checkSize('.assistance-action', 337, 94)
    await checkSize('.return-home', 337, 111)
    const home = await page.locator('.return-home svg').boundingBox()
    assert.deepEqual([home.width, home.height], [36, 36])
    const icon = await page.locator('.complete-icon').boundingBox()
    assert.deepEqual([icon.x, icon.y, icon.width, icon.height].map(Math.round), [45, 170, 48, 48])
    await page.clock.fastForward(29_000)
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    await page.clock.fastForward(1_000)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    assert.equal(await fill('.assistance-action'), 'rgb(244, 246, 251)')
  } finally {
    await browser.close()
  }
})

test('browser back prompts before cancelling an active demo call', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: 'helpbox-demo-' + crypto.randomUUID(),
        participant_token: 'test-token',
        server_url: 'wss://signal.test',
      } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).click()
    await page.getByRole('button', { name: 'Leave call', exact: true }).waitFor()
    await page.evaluate(() => history.back())
    await page.getByRole('heading', { name: 'Leave the call?', exact: true }).waitFor()
    const stay = page.getByRole('button', { name: 'Stay on call', exact: true })
    const cancel = page.getByRole('dialog').getByRole('button', { name: 'Leave call', exact: true })
    assert.equal(await stay.evaluate(button => button.offsetTop), await cancel.evaluate(button => button.offsetTop))
    assert.ok((await cancel.boundingBox()).x < (await stay.boundingBox()).x)
    assert.match(await stay.evaluate(el => getComputedStyle(el).boxShadow), /inset/)
    await stay.click()
    await page.getByRole('button', { name: 'Leave call', exact: true }).waitFor()
    await page.evaluate(() => history.back())
    await page.getByRole('heading', { name: 'Leave the call?', exact: true }).waitFor()
    await cancel.click()
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})

test('a recently expired invitation shows only the remaining completion time', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.clock.install()
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ status: 410, json: { remainingMs: 8000 } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin + '/call/' + crypto.randomUUID())
    const home = page.getByRole('link', { name: 'Return home', exact: true })
    await home.waitFor()
    assert.equal(await home.getAttribute('href'), '/')
    await page.clock.fastForward(7000)
    assert.ok(await home.isVisible())
    await page.clock.fastForward(1000)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})
