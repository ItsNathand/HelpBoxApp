import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

test('demo invitations skip manual entry and keep the room on retry', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const id = crypto.randomUUID()
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } })
    const rooms = []
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') {
        rooms.push(route.request().postDataJSON().room_name)
        return route.fulfill({ status: 503 })
      }
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin + '/call/' + id)
    const join = page.getByRole('button', { name: 'Join the call', exact: true })
    await join.waitFor()
    assert.equal(rooms.length, 0)
    for (let attempt = 0; attempt < 2; attempt++) {
      assert.equal(await page.locator('.field-label, .brand-action, .call-action-art').count(), 0)
      await join.click()
      await page.getByText('Could not connect. Please try again.', { exact: true }).waitFor()
      assert.ok(await join.isEnabled())
    }
    assert.deepEqual(rooms, Array(2).fill('helpbox-demo-' + id))
    await page.getByRole('button', { name: 'Start a new call instead' }).click()
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})

test('leaving a demo call shows the completion screen until the caller returns home', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US' })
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
    await page.goto(origin)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).click()
    await page.getByRole('button', { name: 'Leave call', exact: true }).click()
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
    await page.clock.fastForward(29_000)
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    await page.clock.fastForward(1_000)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
  } finally {
    await browser.close()
  }
})

test('browser back prompts before cancelling an active demo call', async () => {
  const dist = new URL('../integrations/demo/dist/client/', import.meta.url)
  const origin = 'https://demo.helpbox.live'
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US' })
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
    await page.getByRole('heading', { name: 'Stay on call or cancel?', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Stay on call', exact: true }).click()
    await page.getByRole('button', { name: 'Leave call', exact: true }).waitFor()
    await page.evaluate(() => history.back())
    await page.getByRole('heading', { name: 'Stay on call or cancel?', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})
