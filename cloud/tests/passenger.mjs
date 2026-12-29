import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { dist as siteDist, roomPrefix, site, title, urls } from './site.ts'

const dist = siteDist('client/')
const origin = urls.client
// MVP keeps the earlier design. The others follow Penpot "Client · Refined".
const { refined, sample } = site.client
const file = (page, name) => refined ? page.locator(`.upload-tiles li[title="${name}"]`) : page.getByText(name)

async function leaveCall(page) {
  await page.locator('.standalone-leave').click()
  // Skip the wait for the dialog animation: the test call cannot stay connected for long.
  if (refined) await page.locator('.call-leave-cancel').dispatchEvent('click')
}

async function pressControl(page, control) {
  await control.hover()
  const style = () => control.evaluate(el => {
    const { boxShadow, backgroundColor, transform } = getComputedStyle(el)
    return { boxShadow, backgroundColor, transform }
  })
  const before = await style()
  assert.match(before.boxShadow, /inset/)
  await page.mouse.down()
  assert.deepEqual(await style(), { ...before, boxShadow: 'none' })
  await page.mouse.up()
}

test('invitations join directly and retry the same room after refresh', async () => {
  const id = crypto.randomUUID()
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
    if (sample) await page.getByText('Estimated wait: 2 min').waitFor()
    else assert.match(await page.getByRole('timer').innerText(), /2:0[5-9]/)
    assert.deepEqual(rooms, Array(3).fill(roomPrefix + id))
    assert.equal(page.url(), origin + '/call/' + id)
  } finally {
    await browser.close()
  }
})

test('leaving a call shows the completion screen until the caller returns home', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.clock.install()
    // Keep signaling pending so leaving the call requires no live room.
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/waiting-ads') return route.fulfill({ json: [{ src: '/assets/helpbox-logo.png', alt: { en: 'Share a Coke' } }] })
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: roomPrefix + crypto.randomUUID(),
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
    if (site.id === 'demo') assert.equal(await page.locator('.intro').evaluate(el => getComputedStyle(el).color), 'rgb(33, 69, 230)')
    assert.deepEqual(await page.locator('.demo-info a').evaluateAll(links => links.map(el =>
      getComputedStyle(el).textDecorationLine)), ['underline', 'underline'])
    const actionDepth = () => page.locator('.assistance-action, .home-call-action, .return-home').evaluateAll(elements =>
      elements.map(el => [getComputedStyle(el).borderRadius, getComputedStyle(el).boxShadow]))
    const homeDepth = await actionDepth()
    const logo = await page.locator('.helpbox-logo').elementHandle()
    assert.equal(await page.getByText('Terms and conditions').getAttribute('href'), '/terms')
    await pressControl(page, page.locator('.home-call-action'))
    assert.equal(await page.title(), title)
    const fill = selector => page.locator(selector).evaluate(el => getComputedStyle(el).backgroundColor)
    const ink = selector => page.locator(selector).evaluate(el => getComputedStyle(el).color)
    const ad = page.locator('.waiting-promo')
    await ad.waitFor({ state: 'attached' })
    assert.equal(await ad.getAttribute('data-revealed'), 'false')
    const panel = refined ? { demo: 'rgb(237, 241, 255)', sncf: 'rgb(230, 235, 255)', via: 'rgb(255, 242, 194)' }[site.id] : 'rgb(255, 255, 255)'
    assert.equal(await fill('.camera-panel'), panel)
    const surfaces = () => page.locator('.client-call-status, .camera-panel, .camera-preview, .switch-camera, .combined-attachment').evaluateAll(elements =>
      elements.map(el => [getComputedStyle(el).borderRadius, getComputedStyle(el).boxShadow]))
    const waitingSurfaces = await surfaces()
    assert.equal(waitingSurfaces.length, 5)
    assert.ok(waitingSurfaces.every(([radius]) => radius === '15px'))
    if (!refined) assert.deepEqual(waitingSurfaces[3], waitingSurfaces[4])
    assert.equal(waitingSurfaces[2][1].match(/inset/g)?.length, 2)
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
    await file(page, pdf.name).waitFor()
    await page.getByText('File added', { exact: true }).waitFor()
    await page.clock.fastForward(1700)
    assert.equal(await page.locator('.upload-confirmation').count(), 0)
    assert.equal(uploads.length, 2)
    assert.equal(uploads[1].headers().authorization, 'Bearer test-token')
    assert.equal(decodeURIComponent(uploads[1].headers()['x-file-name']), pdf.name)
    assert.deepEqual(uploads[1].postDataBuffer(), pdf.buffer)
    assert.equal(await page.locator('dialog[open]').count(), 0)
    await page.clock.fastForward(400)
    assert.equal(await ad.getAttribute('data-revealed'), 'false')
    await page.clock.fastForward(1000)
    await ad.waitFor({ state: 'visible' })
    assert.equal(await ad.getAttribute('data-revealed'), 'true')
    await checkSize('.camera-preview', 158, 152)
    await checkSize('.switch-camera', 149, 54)
    await checkSize('.combined-attachment', 149, 88)
    await checkSize('.standalone-leave', 337, 54)
    assert.equal(await fill('.camera-panel'), panel)
    assert.deepEqual(await surfaces(), waitingSurfaces)
    if (refined) await checkSize('.upload-tiles li', 162, 126)
    else await checkSize('.camera-panel .upload-list > span', 158, 43)
    if (!refined) assert.equal(await fill('.upload-list > span'), 'rgb(237, 241, 255)')
    for (const selector of ['.combined-attachment', '.switch-camera', '.standalone-leave']) {
      const shadow = await page.locator(selector).evaluate(el => getComputedStyle(el).boxShadow)
      assert.equal(shadow.match(/inset/g)?.length, 2, selector)
    }
    for (const selector of ['.combined-attachment', '.switch-camera']) {
      assert.equal(await fill(selector), 'rgb(255, 255, 255)')
    }
    assert.ok(await page.locator('.switch-camera').isDisabled())
    assert.equal(await page.locator('.client-invite').count(), 0)
    assert.equal(await page.locator('.call-badge').innerText(), 'Connecting')
    assert.equal(await ink('.switch-camera svg'), 'rgb(115, 125, 144)')
    assert.equal(await ink('.switch-camera'), 'rgb(115, 125, 144)')
    if (!refined) assert.ok(await page.locator('.standalone-leave').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
    await pressControl(page, page.locator('.standalone-leave'))
    if (refined) await page.locator('.call-leave-cancel').dispatchEvent('click')
    if (sample) {
      // The sample recap follows after five seconds, and home after thirty.
      await page.getByRole('heading', { name: 'Call ended', exact: true }).waitFor()
      await page.clock.fastForward(4_000)
      assert.equal(await page.locator('.recap-ready').count(), 0)
      await page.clock.fastForward(1_000)
      await page.getByRole('heading', { name: 'Here’s your recap' }).waitFor()
      assert.equal(await page.locator('.recap-ready li').count(), 3)
      // The card unfolds from its earlier height and settles at the full one.
      assert.equal(await page.locator('.recap-card').evaluate(el => el.style.getPropertyValue('--folded')), '324px')
      await page.waitForFunction(() => Math.abs(document.querySelector('.recap-card').getBoundingClientRect().height - 520) < 1)
      await checkSize('.recap-call', 337, 64)
      await page.clock.fastForward(25_000)
      await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
      return
    }
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
    assert.equal(await page.locator('.complete-icon circle').evaluate(circle => getComputedStyle(circle).strokeDasharray), 'none')
    if (site.id === 'demo') assert.equal(await fill('.assistance-action'), 'rgb(244, 246, 251)')
    await checkSize('.assistance-action', 337, 94)
    await checkSize('.return-home', 337, 111)
    assert.deepEqual(await actionDepth(), homeDepth)
    const home = await page.locator('.return-home svg').boundingBox()
    assert.deepEqual([home.width, home.height], [36, 36])
    const icon = await page.locator('.complete-icon').boundingBox()
    assert.deepEqual([icon.x, icon.y, icon.width, icon.height].map(Math.round), [28, 170, 48, 48])
    await page.clock.fastForward(29_000)
    await page.getByRole('heading', { name: 'Call ended.', exact: true }).waitFor()
    await page.clock.fastForward(1_000)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    if (site.id === 'demo') assert.equal(await fill('.assistance-action'), 'rgb(244, 246, 251)')
    assert.ok(await logo.evaluate(el => el.isConnected))
    const header = await page.locator('.app-header').elementHandle()
    await page.getByRole('link', { name: 'About', exact: true }).click()
    await page.getByRole('heading', { name: 'About HelpBox' }).waitFor()
    assert.equal(page.url(), origin + '/about')
    await page.getByRole('link', { name: 'Terms and conditions' }).click()
    assert.equal(page.url(), origin + '/terms')
    assert.ok(await header.evaluate(el => el.isConnected))
    await page.getByRole('heading', { name: refined ? 'Terms & conditions' : 'Terms and conditions' }).waitFor()
    await page.getByRole('link', { name: 'Return home' }).click()
    await page.getByRole('button', { name: 'Call an agent' }).waitFor()
    assert.equal(page.url(), origin + '/')
    await page.goBack()
    await page.locator('.demo-terms').waitFor()
    await page.goForward()
    await page.locator('.home-call-action').waitFor()
    await page.goBack()
    await page.locator('.demo-terms').waitFor()
    await page.locator('.helpbox-logo').click()
    await page.locator('.home-call-action').waitFor()
    assert.ok(await header.evaluate(el => el === document.querySelector('.app-header')))
    assert.ok(await logo.evaluate(el => el === document.querySelector('.helpbox-logo')))
  } finally {
    await browser.close()
  }
})

test('the waiting screen never shows the phone while ads load, are empty or fail', async () => {
  const browser = await chromium.launch()
  try {
    await Promise.all(['ads', 'empty', 'failed'].map(async outcome => {
      const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
      page.setDefaultTimeout(5000)
      await page.routeWebSocket('wss://signal.test/**', () => {})
      let respond
      const held = new Promise(resolve => { respond = resolve })
      await page.route('**/*', async route => {
        const { pathname } = new URL(route.request().url())
        if (pathname === '/waiting-ads') {
          await held
          return outcome === 'failed' ? route.fulfill({ status: 503 })
            : route.fulfill({ json: outcome === 'empty' ? [] : [{ src: '/assets/helpbox-logo.png', alt: { en: 'Share a Coke' } }] })
        }
        if (pathname === '/token') return route.fulfill({ json: {
          room_name: roomPrefix + crypto.randomUUID(), participant_token: 'test-token', server_url: 'wss://signal.test',
        } })
        const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
        return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
      })
      await page.goto(origin)
      await page.getByRole('button', { name: 'Call an agent', exact: true }).click()
      const media = page.locator('.call-media')
      await media.waitFor()
      const phone = media.locator('.phone-art')
      assert.equal(await phone.count(), 0)
      assert.equal(await media.locator('.video-placeholder').count(), 0)
      const height = await media.evaluate(el => el.offsetHeight)
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/wait-' + outcome + '-loading.png' })
      respond()
      if (outcome === 'ads') {
        await page.getByRole('img', { name: 'Share a Coke' }).waitFor()
        assert.equal(await media.evaluate(el => el.offsetHeight), height)
      } else await media.locator(site.client.waitingLink ? '.integration-waiting' : '.video-placeholder').waitFor()
      assert.equal(await phone.count(), 0)
      if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/wait-' + outcome + '.png' })
    }))
  } finally {
    await browser.close()
  }
})

test('small screens keep every camera control in view and leave call reachable', async () => {
  const browser = await chromium.launch()
  try {
    {
      const page = await browser.newPage({ locale: 'fr-FR', reducedMotion: 'reduce', viewport: { width: 320, height: 480 } })
      page.setDefaultTimeout(5000)
      await page.routeWebSocket('wss://signal.test/**', () => {})
      await page.route('**/*', route => {
        const { pathname } = new URL(route.request().url())
        if (pathname === '/waiting-ads') return route.fulfill({ json: [] })
        if (pathname === '/token') return route.fulfill({ json: {
          room_name: roomPrefix + crypto.randomUUID(), participant_token: 'test-token', server_url: 'wss://signal.test',
        } })
        const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
        return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
      })
      await page.goto(origin)
      await page.locator('.home-call-action').click()
      await page.locator('.camera-panel').waitFor()
      for (const [width, height] of [[320, 480], [360, 640], [568, 320], [844, 390]]) {
        await page.setViewportSize({ width, height })
        const result = await page.evaluate(() => {
          scrollTo(0, 0)
          const box = selector => document.querySelector(selector).getBoundingClientRect()
          const panel = box('.camera-panel')
          const inside = [...document.querySelectorAll('.camera-panel :is(button, label)')]
            .every(el => el.getBoundingClientRect().right <= panel.right + 1)
          const visible = panel.top >= 0 && panel.bottom <= innerHeight && box('.call-media').height >= 84
          const sideways = document.scrollingElement.scrollWidth > innerWidth
          scrollTo(0, document.scrollingElement.scrollHeight)
          return { inside, visible, sideways, leave: box('.standalone-leave').bottom <= innerHeight }
        })
        assert.deepEqual(result, { inside: true, visible: true, sideways: false, leave: true }, `${width}x${height}`)
      }
    }
  } finally {
    await browser.close()
  }
})

test('in-call About and Terms keep the same room and uploads', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/documents') return route.fulfill({ status: 201 })
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: roomPrefix + crypto.randomUUID(),
        participant_token: 'test-token',
        server_url: 'wss://signal.test',
      } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).click()
    await page.getByRole('button', { name: 'Leave call', exact: true }).waitFor()
    const pdf = { name: 'ticket.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') }
    await page.locator('.combined-attachment input').setInputFiles(pdf)
    await file(page, pdf.name).waitFor()
    const roomUrl = page.url()
    const preview = await page.locator('.camera-preview').elementHandle()
    await page.locator('.demo-info a[href="/about"]').click()
    await page.getByRole('heading', { name: 'About HelpBox' }).waitFor()
    assert.equal(await page.locator('.learn-more').getAttribute('href'), 'https://helpbox.live/')
    assert.equal(await page.locator('.camera-preview').isVisible(), false)
    await page.locator('.demo-info a[href="/terms"]').click()
    await page.locator('.demo-terms').waitFor()
    assert.equal(page.url(), roomUrl)
    await page.getByRole('link', { name: 'Return to call' }).click()
    await page.locator('.camera-preview').waitFor()
    assert.ok(await preview.evaluate(el => el === document.querySelector('.camera-preview')))
    await file(page, pdf.name).waitFor()
    assert.equal(page.context().pages().length, 1)
    await page.locator('.demo-info a[href="/terms"]').click()
    await page.locator('.demo-terms').waitFor()
    await page.goBack()
    await page.locator('.camera-preview').waitFor()
    assert.equal(await page.locator('dialog[open]').count(), 0)
    // The logo asks before leaving the call, then goes straight home.
    const logo = page.getByRole('link', { name: 'Back to home' })
    const prompt = page.getByRole('dialog', { name: 'Leave the call?' })
    await page.locator('.demo-info a[href="/about"]').click()
    await page.locator('.demo-about').waitFor()
    await logo.click()
    await prompt.getByRole('button', { name: 'Stay on call' }).click()
    await page.locator('.camera-preview').waitFor()
    assert.equal(page.url(), roomUrl)
    await logo.click()
    await prompt.getByRole('button', { name: 'Leave call' }).click()
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    assert.equal(await page.getByText('Call ended.').count(), 0)
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})

test('browser back prompts before cancelling an active call', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: roomPrefix + crypto.randomUUID(),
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
    await pressControl(page, stay)
    await page.getByRole('button', { name: 'Leave call', exact: true }).waitFor()
    await page.evaluate(() => history.back())
    await page.getByRole('heading', { name: 'Leave the call?', exact: true }).waitFor()
    await pressControl(page, cancel)
    await page.getByRole('heading', { name: sample ? 'Call ended' : 'Call ended.', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})

test('a recently expired invitation shows only the remaining completion time', async () => {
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
    // The recap was ready long before this refresh.
    const home = sample ? page.getByRole('button', { name: 'Call back' }) : page.getByRole('link', { name: 'Return home', exact: true })
    await home.waitFor()
    if (!sample) assert.equal(await home.getAttribute('href'), '/')
    await page.clock.fastForward(7000)
    assert.ok(await home.isVisible())
    await page.clock.fastForward(1000)
    await page.getByRole('button', { name: 'Call an agent', exact: true }).waitFor()
    assert.equal(page.url(), origin + '/')
  } finally {
    await browser.close()
  }
})

test('the sample help center keeps the header, expands answers and can start a call', { skip: site.client.assistanceUrl.en !== '/help' }, async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: roomPrefix + crypto.randomUUID(),
        participant_token: 'test-token', server_url: 'wss://signal.test',
      } })
      if (pathname === '/call-departure') return route.fulfill({ status: 204 })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    const header = await page.locator('.app-header').elementHandle()
    await page.locator('.assistance-action').click()
    await page.getByRole('heading', { name: 'Help center' }).waitFor()
    assert.equal(page.url(), origin + '/help')
    assert.deepEqual(await page.locator('.help-line li').allTextContents(), ['Central', 'Riverside', 'Airport'])
    await page.getByText('Where can I buy a ticket?').click()
    assert.match(await page.locator('details[open] p').innerText(), /HelpBox machine/)
    await page.getByText('How do I get to the airport?').click()
    assert.equal(await page.locator('details[open]').count(), 1)
    assert.match(await page.locator('details[open] p').innerText(), /platform 2/)
    await page.goBack()
    await page.locator('.welcome-home').waitFor()
    await page.goForward()
    await page.locator('.demo-help').waitFor()
    assert.ok(await header.evaluate(el => el.isConnected))
    await page.getByRole('button', { name: 'Call an agent' }).click()
    await leaveCall(page)
    if (sample) {
      await page.getByRole('button', { name: 'Call back' }).waitFor({ timeout: 10_000 })
      return
    }
    await page.locator('.call-ended .assistance-action').click()
    await page.locator('.demo-help').waitFor()
    assert.equal(page.url(), origin + '/help')
  } finally {
    await browser.close()
  }
})

test('missing calls keep the header and only start a new room on request', async () => {
  const { readFile } = await import('node:fs/promises')
  const html = (await readFile(new URL('index.html', dist), 'utf8')).replace('<div id="root">', '<div id="root" data-missing-call>')
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US' })
    let requests = 0
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') {
        requests++
        assert.equal(route.request().postDataJSON().room_name, undefined)
        return route.fulfill({ status: 503 })
      }
      if (pathname.startsWith('/assets/')) return route.fulfill({ path: fileURLToPath(new URL(pathname.slice(1), dist)) })
      return route.fulfill({ status: 404, contentType: 'text/html', body: html })
    })
    await page.goto(origin + '/call/' + crypto.randomUUID())
    const header = await page.locator('.app-header').elementHandle()
    await page.getByRole('button', { name: 'Start new call' }).click()
    await page.locator('.feedback').waitFor()
    assert.equal(requests, 1)
    await page.locator('.demo-info a[href="/terms"]').click()
    await page.locator('.demo-terms').waitFor()
    assert.ok(await header.evaluate(el => el.isConnected))
  } finally {
    await browser.close()
  }
})

test('accessibility settings apply, last and never leave the call', { skip: !refined }, async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 393, height: 852 } })
    page.setDefaultTimeout(5000)
    await page.addInitScript(() => {
      window.spoken = []
      SpeechSynthesis.prototype.speak = speech => { window.spoken.push(speech.text) }
    })
    await page.routeWebSocket('wss://signal.test/**', () => {})
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/token') return route.fulfill({ json: {
        room_name: roomPrefix + crypto.randomUUID(), participant_token: 'test-token', server_url: 'wss://signal.test',
      } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    const settings = page.getByRole('link', { name: 'Accessibility' })
    await page.getByRole('link', { name: 'About', exact: true }).click()
    await page.locator('.demo-about').waitFor()
    await settings.click()
    assert.equal(page.url(), origin + '/accessibility')
    await page.getByRole('radio', { name: 'Large' }).click()
    await page.getByRole('switch', { name: 'High contrast' }).click()
    await page.getByRole('switch', { name: 'Less motion' }).click()
    assert.ok(await page.getByRole('switch', { name: 'Captions' }).isDisabled())
    await page.getByRole('switch', { name: 'Read aloud' }).click()
    assert.match(await page.evaluate(() => window.spoken.at(-1)), /Accessibility/)
    // Close goes back to the page that opened the settings.
    await page.getByRole('button', { name: 'Close' }).click()
    await page.getByRole('heading', { name: 'About HelpBox' }).waitFor()
    await page.waitForFunction(() => /About HelpBox/.test(window.spoken.at(-1)))
    await page.goto(origin)
    assert.deepEqual(await page.locator('html').evaluate(el => [el.dataset.textSize, el.hasAttribute('data-high-contrast'), el.hasAttribute('data-less-motion')]),
      ['large', true, true])
    assert.equal(await page.evaluate(() => document.scrollingElement.scrollWidth > innerWidth), false)
    await page.getByRole('button', { name: 'Call an agent' }).click()
    await page.locator('.camera-preview').waitFor()
    const url = page.url()
    await settings.click()
    await page.getByRole('heading', { name: 'Accessibility' }).waitFor()
    await page.getByRole('button', { name: 'Close' }).click()
    await page.locator('.camera-preview').waitFor()
    assert.equal(page.url(), url)
  } finally {
    await browser.close()
  }
})
