import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { holdCalls } from './hold-calls.mjs'
import { dist as siteDist, roomPrefix, site, title, urls, worker } from './site.ts'

const dist = siteDist('staff/')
const origin = urls.staff
// The staffing chart comes first, so the staff list has its own heading.
const headings = { 'Manage Staff': 'Staff members' }

for (const mobile of [false, true]) {
  test('staff queue and dialogs on ' + (mobile ? 'mobile' : 'desktop'), async () => {
    const room = roomPrefix + crypto.randomUUID()
    const title = 'Call ' + room.slice(-6).toUpperCase()
    const browser = await chromium.launch()
    try {
      const page = await browser.newPage({ locale: 'en-US', viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 840 } })
      page.setDefaultTimeout(15000)
      await page.addInitScript(deny => {
        window.mediaChecks = []
        window.stopped = 0
        window.ringPlaying = () => [...document.querySelectorAll('audio')].some(audio => !audio.paused && audio.src.includes('pending-ring'))
        const play = HTMLMediaElement.prototype.play
        HTMLMediaElement.prototype.play = function () {
          const result = play.call(this)
          if (this.src.includes('pending-ring')) window.ringStarts = (window.ringStarts || 0) + 1
          return result
        }
        window.ringStarts = 0
        navigator.mediaDevices.getUserMedia = async constraints => {
          window.mediaChecks.push(constraints)
          if (deny) throw new DOMException('Denied', 'NotAllowedError')
          return { getTracks: () => ['audio', 'video'].map(kind => ({ kind, stop: () => window.stopped++ })) }
        }
      }, mobile)
      await holdCalls(page)
      let ends = 0
      let away = '0'
      const joinedAt = Date.now() - 76000
      await page.route('**/*', route => {
        const { pathname, search } = new URL(route.request().url())
        if (pathname === '/staff-session') {
          if (route.request().method() === 'PUT') away = new URLSearchParams(search).get('away')
          return route.fulfill({ status: 204, headers: { 'X-Staff-Name': encodeURIComponent('Zoé Test'), 'X-Staff-Away': away } })
        }
        if (pathname === '/calls' || pathname === '/token') assert.equal(route.request().headers().authorization, undefined)
        if (pathname === '/calls') return route.fulfill({ json: { calls: [{ room, joinedAt }] } })
        if (pathname === '/token') {
          assert.equal(route.request().postDataJSON().answer, true)
          assert.equal(route.request().postDataJSON().room_name, room)
          return route.fulfill({ json: { room_name: room, participant_token: 'test-token', server_url: 'wss://signal.test' } })
        }
        if (pathname === '/call-departure') {
          assert.equal(search, '?ended=1')
          return route.fulfill({ status: ++ends === 1 ? 503 : 204 })
        }
        const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
        return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
      })
      await page.goto(origin)
      await page.getByText(title).waitFor()
      await page.getByRole('heading', { name: 'Answer calls' }).click()
      await page.getByText('Ringing').waitFor()
      await page.waitForFunction(() => window.ringPlaying())
      assert.equal(await page.title(), 'Incoming call')
      assert.equal(await page.locator('.desk-name').textContent(), 'Zoé Test')
      await page.waitForFunction(() => window.mediaChecks.length)
      assert.deepEqual(await page.evaluate(() => window.mediaChecks), [{ video: true, audio: true }])
      if (mobile) {
        await page.getByText(/Check camera and microphone permissions/).waitFor()
        await page.locator('.desk-inline-status button').click()
      } else assert.equal(await page.evaluate(() => window.stopped), 2)
      assert.match(await page.locator('.queue-wait').innerText(), /Waiting · 1:/)
      assert.equal(await page.locator('#queue input').count(), 0)
      const account = page.locator('.desk-logout')
      await account.click()
      await page.getByRole('dialog', { name: 'Sign out?' }).getByText('Cancel').click()
      await page.getByRole('switch', { name: 'Available' }).click()
      await page.getByRole('switch', { name: 'Unavailable', checked: false }).waitFor()
      await page.reload()
      await page.getByRole('heading', { name: 'Calls Paused', exact: true }).waitFor()
      await page.waitForFunction(() => !window.ringPlaying())
      const afterAway = await page.evaluate(() => window.ringStarts)
      await page.waitForTimeout(1600)
      assert.equal(await page.evaluate(() => window.ringPlaying()), false)
      assert.equal(await page.evaluate(() => window.ringStarts), afterAway)
      await page.getByRole('button', { name: 'Set available' }).click()
      await page.waitForFunction(() => window.ringPlaying())
      const answer = page.locator('.waiting-calls button')
      const appearance = () => answer.evaluate(button => {
        const { boxShadow, transform } = getComputedStyle(button)
        return { boxShadow, transform }
      })
      const resting = await appearance()
      await answer.hover()
      await answer.evaluate(button => Promise.all(button.getAnimations().map(animation => animation.finished)))
      assert.deepEqual(await appearance(), resting)
      await page.mouse.down()
      assert.deepEqual(await appearance(), { boxShadow: 'none', transform: 'none' })
      await page.mouse.up()
      await page.getByRole('heading', { name: title }).waitFor()
      if (!mobile) {
        // Penpot: Staff / Active call at 1280 × 840.
        const size = selector => page.locator(selector).evaluate(el => [el.offsetWidth, el.offsetHeight])
        assert.deepEqual(await size('.desk-card'), [708, 640])
        assert.deepEqual(await size('.desk-stage'), [660, 400])
        assert.deepEqual(await size('.desk-call aside'), [380, 640])
      }
      await page.waitForFunction(() => !window.ringPlaying())
      const afterAnswer = await page.evaluate(() => window.ringStarts)
      await page.waitForTimeout(1600)
      assert.equal(await page.evaluate(() => window.ringPlaying()), false)
      assert.equal(await page.evaluate(() => window.ringStarts), afterAnswer)
      const media = page.getByRole('button', { name: 'Turn on camera and microphone' })
      assert.equal(await media.locator('svg').count(), 2)
      assert.ok(await media.isDisabled())
      await page.locator('#documents').evaluate(section => {
        const dataTransfer = new DataTransfer()
        dataTransfer.items.add(new File(['%PDF-1.7'], 'Travel information.pdf', { type: 'application/pdf' }))
        section.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }))
      })
      const share = page.getByRole('dialog', { name: 'Share document' })
      await share.getByText('Travel information.pdf').waitFor()
      assert.ok(await share.getByText('Send file').isDisabled())
      await share.getByText('Cancel').click()
      await page.locator('#desk-notes').fill('keep notes')
      assert.equal(await page.locator('#desk-recap').count(), site.recap ? 1 : 0)
      if (site.recap) await page.locator('#desk-recap').fill('Go to hall D')
      await page.locator('.desk-end').click()
      const dialog = page.getByRole('dialog')
      await dialog.getByText('Stay on call').click()
      assert.equal(await page.locator('#desk-notes').inputValue(), 'keep notes')
      if (site.recap) assert.equal(await page.locator('#desk-recap').inputValue(), 'Go to hall D')
      assert.equal(ends, 0)
      await page.evaluate(() => history.back())
      await dialog.waitFor()
      assert.ok(await dialog.evaluate(el => el.getBoundingClientRect().right <= innerWidth))
      const confirm = dialog.getByRole('button', { name: 'End call' })
      await confirm.click()
      await dialog.getByRole('alert').waitFor()
      await confirm.click()
      await page.getByText('No calls waiting').waitFor()
      assert.equal(await page.evaluate(() => sessionStorage.getItem('helpbox:recap')), null)
      await page.getByText(title + ' ended.', { exact: false }).waitFor()
      assert.equal(ends, 2)
      assert.equal(await page.evaluate(() => window.mediaChecks.length), 1)
      assert.equal(page.url(), origin + '/')
      assert.equal(await page.locator('#queue input').count(), 0)
    } finally { await browser.close() }
  })
}

test('two sessions of the same agent share status and sign-out', async () => {
  const { callNotFound } = await import('../backend/src/sites/staff-not-found.ts')
  const room = roomPrefix + crypto.randomUUID()
  const browser = await chromium.launch()
  let away = '0'
  let failing = false
  let signedIn = true
  async function open(path = '/') {
    // Separate contexts share no storage, like two devices.
    const page = await (await browser.newContext({ locale: 'en-US' })).newPage()
    page.setDefaultTimeout(15000)
    await page.route('**/*', async route => {
      const { pathname, searchParams } = new URL(route.request().url())
      if (pathname === '/staff-session') {
        if (!signedIn) return route.fulfill({ status: 401 })
        if (route.request().method() === 'PUT') {
          if (failing) return route.fulfill({ status: 503 })
          away = searchParams.get('away')
        }
        return route.fulfill({ status: 204, headers: { 'X-Staff-Name': 'Zoe', 'X-Staff-Away': away } })
      }
      if (pathname === '/calls') return route.fulfill({ json: away === '1' ? { calls: [], away: true } : { calls: [{ room, joinedAt: Date.now() }] } })
      if (pathname.startsWith('/call/')) return route.fulfill({
        status: 404, contentType: 'text/html', body: await callNotFound(site, new Request(origin + pathname), 'staff').text(),
      })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin + path)
    return page
  }
  const status = (page, name) => page.getByRole('switch', { name, exact: true })
  try {
    const pages = [await open(), await open(), await open('/call/missing')]
    for (const page of pages) await status(page, 'Available').waitFor()
    await status(pages[0], 'Available').click()
    for (const page of pages) await status(page, 'Unavailable').waitFor()
    assert.equal(await pages[1].locator('.waiting-calls').count(), 0)
    await status(pages[2], 'Unavailable').click()
    for (const page of pages) await status(page, 'Available').waitFor()
    await pages[1].locator('.waiting-calls').waitFor()
    await status(await open(), 'Available').waitFor()
    // A status that was not saved must not look saved.
    failing = true
    await status(pages[0], 'Available').click()
    await status(pages[0], 'Available').waitFor()
    assert.equal(away, '0')
    failing = false
    await status(pages[1], 'Available').click()
    await status(pages[0], 'Unavailable').waitFor()
    // Holding the handle moves it with the pointer, and letting go picks the nearest side.
    const page = pages[0]
    const handle = page.locator('.desk-switch i')
    const left = async () => (await handle.boundingBox()).x
    await page.waitForFunction(() => !document.querySelector('.desk-switch').getAnimations({ subtree: true }).length)
    const start = await left()
    const y = (await handle.boundingBox()).y + 12
    const settled = x => page.waitForFunction(x => Math.abs(document.querySelector('.desk-switch i').getBoundingClientRect().x - x) < .5, x)
    await page.mouse.move(start + 12, y)
    await page.mouse.down()
    for (const distance of [10, 30, 60, 40, 92, 150]) {
      await page.mouse.move(start + 12 + distance, y + distance)
      await settled(start + Math.min(92, distance))
      assert.equal(away, '1')
    }
    await page.mouse.move(start + 12 + 30, y)
    await page.mouse.up()
    await settled(start)
    assert.equal(away, '1')
    await page.mouse.move(start + 12, y)
    await page.mouse.down()
    await page.mouse.move(start + 12 + 60, y)
    await page.mouse.up()
    await settled(start + 92)
    for (const other of pages) await status(other, 'Available').waitFor()
    assert.equal(away, '0')
    // A drag that was not saved slides back, and the keyboard still works after a drag.
    failing = true
    await page.mouse.move(start + 92 + 12, y)
    await page.mouse.down()
    await page.mouse.move(start + 12, y)
    await page.mouse.up()
    await settled(start + 92)
    assert.equal(away, '0')
    failing = false
    await status(page, 'Available').press('Space')
    await settled(start)
    assert.equal(away, '1')
    signedIn = false
    for (const page of pages.slice(0, 2)) await page.locator('.staff-entry').waitFor()
  } finally { await browser.close() }
})

test('the staff logo returns to the queue and asks before ending a call', async () => {
  const room = roomPrefix + crypto.randomUUID()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    await holdCalls(page)
    const departures = []
    await page.route('**/*', route => {
      const { pathname, search } = new URL(route.request().url())
      if (pathname === '/staff-session') return route.fulfill({ status: 204 })
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname === '/manage/staff') return route.fulfill({ json: [] })
      if (pathname === '/calls') return route.fulfill({ json: { calls: departures.length ? [] : [{ room, joinedAt: Date.now() }] } })
      if (pathname === '/token') return route.fulfill({ json: { room_name: room, participant_token: 'test-token', server_url: 'wss://signal.test' } })
      if (pathname === '/call-departure') {
        departures.push(search)
        return route.fulfill({ status: 204 })
      }
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    const logo = page.getByRole('link', { name: 'Back to home' })
    // The raised pill glides to the selected tab and lands exactly on it.
    const pill = () => page.evaluate(() => {
      const box = el => { const { x, y, width, height } = el.getBoundingClientRect(); return [x, y, width, height].map(Math.round) }
      return { pill: box(document.querySelector('.desk-nav i')), tab: box(document.querySelector('.desk-nav [aria-current]')) }
    })
    await page.getByRole('button', { name: 'Manage Staff' }).waitFor()
    const start = await pill()
    assert.deepEqual(start.pill, start.tab)
    await page.getByRole('button', { name: 'Manage Staff' }).click()
    const path = await page.evaluate(async () => {
      const el = document.querySelector('.desk-nav i')
      const running = el.getAnimations()
      running.forEach(animation => { animation.pause(); animation.currentTime = 80 })
      const x = el.getBoundingClientRect().x
      running.forEach(animation => animation.play())
      return x
    })
    await page.waitForFunction(() => !document.querySelector('.desk-nav i').getAnimations().length)
    const end = await pill()
    assert.deepEqual(end.pill, end.tab)
    assert.ok(path > start.pill[0] && path < end.pill[0])
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForFunction(() => {
      const [a, b] = ['.desk-nav i', '.desk-nav [aria-current]'].map(s => document.querySelector(s).getBoundingClientRect())
      return Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1
    })
    await page.setViewportSize({ width: 1280, height: 840 })
    await page.getByRole('heading', { name: headings['Manage Staff'] }).waitFor()
    await logo.click()
    await page.getByRole('heading', { name: 'Answer Calls' }).waitFor()
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/desk.png' })
    await page.locator('.waiting-calls button').first().click()
    await page.locator('.desk-end').waitFor()
    const dialog = page.getByRole('dialog', { name: 'End this call?' })
    await logo.click()
    await dialog.getByText('Stay on call').click()
    assert.ok(await page.locator('.desk-end').isVisible())
    assert.deepEqual(departures, [])
    await logo.click()
    await dialog.getByRole('button', { name: 'End call' }).click()
    await page.getByRole('heading', { name: 'Answer Calls' }).waitFor()
    assert.deepEqual(departures, ['?ended=1'])
    assert.equal(page.url(), origin + '/')
  } finally { await browser.close() }
})

test('management shows a message while more than two devices are connected', async () => {
  const browser = await chromium.launch()
  let devices = 3
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/staff-session') return route.fulfill({ status: 204, headers: { 'X-Staff-Devices': String(devices) } })
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname.startsWith('/manage/')) return route.fulfill(devices > 2 ? { status: 409, json: { error: 'too-many-devices' } } : { json: [] })
      if (pathname === '/calls') return route.fulfill({ json: { calls: [] } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    await page.getByText('No calls waiting').waitFor()
    for (const name of ['Manage Ads', 'Manage Staff']) {
      await page.getByRole('button', { name }).click()
      await page.getByRole('heading', { name, exact: true }).waitFor()
      await page.getByText('Looks like more than two devices are connected').waitFor()
      await page.getByText('Please log out from at least one device.').waitFor()
      if (process.env.SHOTS) {
        await page.screenshot({ path: process.env.SHOTS + '/slide.png', clip: { x: 640, y: 0, width: 640, height: 110 } })
        await page.waitForTimeout(700)
        await page.screenshot({ path: process.env.SHOTS + '/devices.png' })
      }
    }
    devices = 2
    await page.getByText('No staff members').waitFor()
    devices = 3
    await page.getByText('Please log out from at least one device.').waitFor()
  } finally { await browser.close() }
})

test('staff login exchanges Supabase credentials for an HTTP-only session', async t => {
  const env = { SUPABASE_URL: 'https://auth.invalid', SUPABASE_SECRET_KEY: 'test' }
  const browser = await chromium.launch()
  let approved = false
  let revoked = false
  let polls = 0
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (String(url).endsWith('/auth/v1/token?grant_type=password')) {
      assert.deepEqual(JSON.parse(init.body), { email: 'agent@example.test', password: 'test-only' })
      return Response.json({ access_token: 'mock.session.token' })
    }
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer mock.session.token')
    if (String(url).endsWith('/auth/v1/logout?scope=local')) {
      revoked = true
      return new Response(null, { status: 204 })
    }
    assert.equal(String(url), env.SUPABASE_URL + '/auth/v1/user')
    return Response.json({ id: 'agent', email_confirmed_at: '2026-01-01', app_metadata: { staff: approved } })
  })
  try {
    const page = await browser.newPage({ locale: 'en-US' })
    page.setDefaultTimeout(15000)
    await page.route('**/*', async route => {
      const request = route.request()
      const { pathname } = new URL(request.url())
      assert.ok(request.url().startsWith(origin), 'the staff app only calls its own site')
      if (pathname === '/staff-session') {
        const response = await worker.fetch(new Request(request.url(), {
          method: request.method(), headers: await request.allHeaders(), body: request.postData() ?? undefined,
        }), env, {})
        return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers) })
      }
      if (pathname === '/calls') {
        polls++
        // A poll can race sign-out. The Worker answers 401 without the cookie.
        const { cookie = '' } = await request.allHeaders()
        if (!cookie.includes('__Host-helpbox-staff=mock.session.token')) return route.fulfill({ status: 401 })
        return route.fulfill({ json: { calls: [] } })
      }
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    await page.locator('.staff-entry button').click()
    await page.getByLabel('Email address').fill('agent@example.test')
    await page.getByLabel('Password').fill('test-only')
    await page.locator('.staff-auth-submit').click()
    await page.getByText('Could not verify staff access.').waitFor()
    assert.equal((await page.context().cookies()).length, 0)
    approved = true
    await page.locator('.staff-auth-submit').click()
    // Calls stay hidden for ten seconds after signing in, and a refresh does not restart that.
    await page.getByText('Get ready').waitFor()
    const signedInAt = Date.now()
    if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: process.env.SHOTS + '/grace.png' }) }
    await page.waitForTimeout(4000)
    await page.reload()
    await page.getByText('Get ready').waitFor()
    assert.equal(polls, 0)
    await page.getByText('No calls waiting').waitFor({ timeout: 15000 })
    assert.ok(Date.now() - signedInAt > 9000 && Date.now() - signedInAt < 13000)
    await page.reload()
    await page.getByText('No calls waiting').waitFor()
    const [cookie] = await page.context().cookies()
    assert.ok(cookie.httpOnly && cookie.secure && cookie.sameSite === 'Strict')
    assert.equal(await page.evaluate(() => document.cookie), '')
    assert.equal(await page.evaluate(() => sessionStorage.length + localStorage.length), 0)
    await page.reload()
    await page.getByText('No calls waiting').waitFor()
    await page.locator('.desk-logout').click()
    await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click()
    await page.locator('.staff-entry').waitFor()
    assert.equal(revoked, true)
    assert.equal((await page.context().cookies()).length, 0)
  } finally { await browser.close() }
})

test('logging out during a call ends the call before the session', async () => {
  const room = roomPrefix + crypto.randomUUID()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    await holdCalls(page)
    const requests = []
    await page.route('**/*', route => {
      const { pathname, search } = new URL(route.request().url())
      if (pathname === '/staff-session') {
        if (route.request().method() === 'DELETE') requests.push('sign out')
        return route.fulfill({ status: 204 })
      }
      if (pathname === '/call-departure') {
        requests.push('end call' + search)
        return route.fulfill({ status: 204 })
      }
      if (pathname === '/calls') return route.fulfill({ json: { calls: [{ room, joinedAt: Date.now() }] } })
      if (pathname === '/token') return route.fulfill({ json: { room_name: room, participant_token: 'test-token', server_url: 'wss://signal.test' } })
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    await page.locator('.waiting-calls button').click()
    await page.locator('.desk-end').waitFor()
    await page.locator('.desk-logout').click()
    const dialog = page.getByRole('dialog', { name: 'Sign out?' })
    await dialog.getByText('This will end the current call.').waitFor()
    await dialog.getByRole('button', { name: 'Sign out' }).click()
    await page.locator('.staff-entry').waitFor()
    assert.deepEqual(requests, ['end call?ended=1', 'sign out'])
  } finally { await browser.close() }
})

test('refreshing keeps staff on the same page and in the same call', async () => {
  const room = roomPrefix + crypto.randomUUID()
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    await holdCalls(page)
    const tokens = []
    let available = true
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/staff-session') return route.fulfill({ status: 204 })
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname.startsWith('/manage/')) return route.fulfill({ json: [] })
      if (pathname === '/calls') return route.fulfill({ json: { calls: tokens.length ? [] : [{ room, joinedAt: Date.now() }] } })
      if (pathname === '/call-departure') return route.fulfill({ status: 204 })
      if (pathname === '/token') {
        tokens.push(route.request().postDataJSON())
        return available ? route.fulfill({ json: { room_name: room, participant_token: 'test-token', server_url: 'wss://signal.test' } })
          : route.fulfill({ status: 409, json: {} })
      }
      const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
      return route.fulfill({ path: fileURLToPath(new URL(file, dist)) })
    })
    await page.goto(origin)
    for (const name of ['Manage Ads', 'Manage Staff', 'Answer Calls']) {
      await page.getByRole('button', { name, exact: true }).click()
      await page.reload()
      await page.getByRole('heading', { name: headings[name] ?? name, exact: true }).waitFor()
      assert.equal(await page.locator('.desk-nav [aria-current]').innerText(), name)
    }
    assert.equal(page.url(), origin + '/')
    await page.locator('.waiting-calls button').click()
    await page.locator('.desk-end').waitFor()
    await page.reload()
    await page.locator('.desk-end').waitFor()
    assert.deepEqual(tokens.map(body => [body.room_name, body.answer, body.resume]), [[room, true, undefined], [room, undefined, true]])
    // A call that is over returns to the queue once, then is forgotten.
    available = false
    await page.reload()
    await page.getByText('This call is no longer available.').waitFor()
    await page.getByText('No calls waiting').waitFor()
    await page.reload()
    await page.getByText('No calls waiting').waitFor()
    assert.equal(tokens.length, 3)
  } finally { await browser.close() }
})

test('adding a staff member sends an email invite in the agent language', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    const sent = []
    await page.route('**/*', route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/staff-session') return route.fulfill({ status: 204 })
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname === '/calls') return route.fulfill({ json: { calls: [] } })
      if (pathname === '/manage/staff') {
        if (route.request().method() === 'GET') return route.fulfill({ json: sent.length ? [{ id: 'new', name: 'New Agent', email: 'new@example.com', language: 'es' }] : [] })
        sent.push(route.request().postDataJSON())
        return route.fulfill({ status: 202 })
      }
      return route.fulfill({ path: fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist)) })
    })
    await page.goto(origin + '/')
    await page.getByRole('button', { name: 'Manage Staff' }).click()
    await page.getByRole('button', { name: 'Add staff member' }).click()
    const dialog = page.getByRole('dialog', { name: 'Send an email invite' })
    assert.deepEqual(await dialog.locator('label').evaluateAll(labels => labels.map(label => label.firstChild.textContent)),
      ['Email address', 'Display name', 'Agent language'])
    if (process.env.SHOTS) {
      await page.waitForTimeout(500)
      await page.screenshot({ path: process.env.SHOTS + '/invite.png' })
      await page.setViewportSize({ width: 390, height: 844 })
      await page.screenshot({ path: process.env.SHOTS + '/invite-phone.png' })
    }
    await dialog.getByLabel('Email address').fill('new@example.com')
    await dialog.getByLabel('Display name').fill('New Agent')
    await dialog.getByLabel('Agent language').selectOption('es')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await dialog.waitFor({ state: 'detached' })
    assert.deepEqual(sent, [{ id: '', email: 'new@example.com', name: 'New Agent', language: 'es' }])
    await page.getByRole('button', { name: 'Edit New Agent' }).click()
    const editor = page.getByRole('dialog', { name: 'Edit staff member' })
    assert.equal(await editor.getByLabel('Agent language').inputValue(), 'es')
    await editor.getByLabel('Agent language').selectOption('de')
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/edit-language.png' })
    await editor.getByRole('button', { name: 'Save' }).click()
    await editor.waitFor({ state: 'detached' })
    assert.deepEqual(sent[1], { id: 'new', name: 'New Agent', language: 'de' })
  } finally { await browser.close() }
})

test('the password page follows the browser language', async () => {
  const browser = await chromium.launch()
  try {
    for (const [locale, title, expired] of [
      ['fr-FR', 'Choisissez votre mot de passe', 'Lien expiré'],
      ['de-DE', 'Passwort festlegen', 'Link abgelaufen'],
      ['es-ES', 'Elija su contraseña', 'Enlace caducado'],
    ]) for (const address of [urls.staff, urls.client]) {
      const page = await browser.newPage({ locale })
      page.setDefaultTimeout(15000)
      await page.route('**/*', route => {
        const { pathname, hostname } = new URL(route.request().url())
        if (pathname === '/staff-session') return route.fulfill({ status: 401 })
        const file = pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html'
        return route.fulfill({ path: fileURLToPath(new URL(file, siteDist(hostname.startsWith('staff') ? 'staff/' : 'client/'))) })
      })
      await page.goto(`${address}/#access_token=a.b.c&type=invite`)
      await page.getByRole('heading', { name: title }).waitFor()
      assert.ok(!page.url().includes('access_token'))
      if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOTS}/password-${locale}.png` }) }
      await page.goto('about:blank')
      await page.goto(`${address}/#error=access_denied&error_code=otp_expired`)
      await page.getByRole('heading', { name: expired }).waitFor()
      await page.close()
    }
  } finally { await browser.close() }
})

test('an invitation link opens the staff site, sets a password and signs in', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    const saved = []
    let signedIn = false
    let status = 422
    await page.route('**/*', route => {
      const request = route.request()
      const { pathname, hostname } = new URL(request.url())
      if (pathname === '/staff-password') {
        assert.equal(request.method(), 'PUT')
        saved.push(request.postDataJSON())
        signedIn = status === 204
        return route.fulfill({ status })
      }
      if (pathname === '/staff-session') return route.fulfill({ status: signedIn ? 204 : 401 })
      if (pathname === '/manage') return route.fulfill({ status: 403 })
      if (pathname === '/calls') return route.fulfill({ json: { calls: [] } })
      const dist = siteDist(hostname.startsWith('staff') ? 'staff/' : 'client/')
      return route.fulfill({ path: fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist)) })
    })
    await page.goto(urls.client + '/#access_token=invite.token.x&expires_in=3600&refresh_token=r&token_type=bearer&type=invite')
    await page.getByRole('heading', { name: 'Choose your password' }).waitFor()
    assert.equal(page.url(), origin + '/')
    if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: process.env.SHOTS + '/password.png' }) }
    await page.getByLabel('New password').fill('long enough')
    const save = page.getByRole('button', { name: 'Save and sign in' })
    await save.click()
    await page.getByText('Choose a stronger password.').waitFor()
    status = 204
    await save.click()
    await page.getByText('Get ready').waitFor()
    await page.getByText('No calls waiting').waitFor({ timeout: 15000 })
    assert.deepEqual(saved, Array(2).fill({ token: 'invite.token.x', password: 'long enough' }))
    signedIn = false
    await page.goto('about:blank')
    await page.goto(urls.client + '/#error=access_denied&error_code=otp_expired&error_description=x')
    await page.getByRole('heading', { name: 'Link expired' }).waitFor()
    if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: process.env.SHOTS + '/expired.png' }) }
    // An expired link can be replaced without asking anyone.
    await page.getByRole('button', { name: 'Email me a link' }).click()
    await page.getByRole('heading', { name: 'Reset your password' }).waitFor()
    await page.getByRole('button', { name: 'Back to sign in' }).click()
    await page.locator('.staff-entry').waitFor()
  } finally { await browser.close() }
})

test('an agent can request a password reset from the sign-in page', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 390, height: 844 } })
    page.setDefaultTimeout(15000)
    const sent = []
    let status = 429
    await page.route('**/*', route => {
      const request = route.request()
      const { pathname } = new URL(request.url())
      if (pathname === '/staff-password') {
        sent.push([request.method(), request.postDataJSON()])
        return route.fulfill({ status })
      }
      if (pathname === '/staff-session') return route.fulfill({ status: 401 })
      return route.fulfill({ path: fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist)) })
    })
    await page.goto(origin)
    await page.locator('.staff-entry section button').first().click()
    await page.getByLabel('Email').fill('agent@example.com')
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/login.png' })
    await page.getByRole('button', { name: 'Forgot password?' }).click()
    assert.equal(await page.getByLabel('Email').inputValue(), 'agent@example.com')
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/forgot.png' })
    const send = page.getByRole('button', { name: 'Email me a link' })
    await send.click()
    await page.getByText('Please wait a minute').waitFor()
    status = 204
    await send.click()
    await page.getByText('If this address has an account').waitFor()
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/sent.png' })
    assert.deepEqual(sent, Array(2).fill(['POST', { email: 'agent@example.com' }]))
    await page.getByRole('button', { name: 'Back to sign in' }).click()
    await page.getByRole('button', { name: 'Sign in' }).waitFor()
  } finally { await browser.close() }
})

test('the staff desk follows the browser language on every page', async () => {
  const room = roomPrefix + crypto.randomUUID()
  const browser = await chromium.launch()
  try {
    await Promise.all([
      [['de-DE'], 'de', 'Anrufe annehmen', 'Annehmen', 'Werbung', 'Personal', 'Mitglied hinzufügen'],
      [['es-ES'], 'es', 'Atender llamadas', 'Atender', 'Anuncios', 'Personal', 'Añadir miembro'],
      [['pl-PL'], 'pl', 'Odbieranie połączeń', 'Odbierz', 'Reklamy', 'Personel', 'Dodaj pracownika'],
      // Italian is not available, so the next language in the browser's list is used.
      [['it-IT', 'fr-FR'], 'fr', 'Répondre aux appels', 'Répondre', 'Publicités', 'Personnel', 'Ajouter un membre'],
    ].map(async ([languages, code, calls, answer, ads, staff, add]) => {
      const page = await browser.newPage({ locale: languages[0], viewport: { width: 1280, height: 840 } })
      page.setDefaultTimeout(15000)
      await page.addInitScript(list => Object.defineProperty(navigator, 'languages', { get: () => list }), languages)
      let away = true
      await page.route('**/*', route => {
        const { pathname } = new URL(route.request().url())
        if (pathname === '/staff-session') {
          if (route.request().method() === 'PUT') away = false
          return route.fulfill({ status: 204, headers: { 'X-Staff-Away': away ? '1' : '0', 'X-Staff-Name': 'Zoe' } })
        }
        if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
        if (pathname.startsWith('/manage/')) return route.fulfill({ json: [{ id: '/assets/helpbox-logo.png', name: 'Zoe', email: 'zoe@example.com', pending: true }] })
        if (pathname === '/calls') return route.fulfill({ json: { calls: [{ room, joinedAt: Date.now() }] } })
        return route.fulfill({ path: fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist)) })
      })
      await page.goto(origin + '/')
      await page.getByRole('heading', { name: calls, exact: true }).waitFor()
      assert.equal(await page.locator('html').getAttribute('lang'), code)
      const screens = []
      const read = async name => {
        screens.push(await page.locator('.staff-desk').innerText())
        // The selected tab's pill follows a resize one frame later.
        await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth)
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/lang-${code}-${name}.png` })
      }
      await page.locator('.desk-away').waitFor()
      await read('paused')
      await page.locator('.desk-away button').click()
      await page.locator('.waiting-calls button').getByText(answer, { exact: true }).waitFor()
      await read('queue')
      await page.getByRole('button', { name: ads, exact: true }).click()
      await page.locator('.management li').waitFor()
      await read('ads')
      await page.getByRole('button', { name: staff, exact: true }).click()
      await page.getByRole('button', { name: add, exact: true }).click()
      await page.locator('.manager-dialog').waitFor()
      await read('staff')
      await page.setViewportSize({ width: 360, height: 740 })
      await read('phone')
      assert.doesNotMatch(screens.join(' '), /\b(Answer|Manage|Available|Unavailable|Calls?|Waiting|Edit|Remove|Save|Cancel|Email|Language|Invitation not|Upload)\b/)
      await page.close()
    }))
  } finally { await browser.close() }
})

test('every desk page carries the brand of its site', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    const missing = []
    const call = { room: roomPrefix + crypto.randomUUID(), joinedAt: Date.now() }
    await page.route('**/*', async route => {
      const { pathname } = new URL(route.request().url())
      if (pathname === '/staff-session') return route.fulfill({ status: 204, headers: { 'X-Staff-Away': '0', 'X-Staff-Name': 'Zoe' } })
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname.startsWith('/manage/')) return route.fulfill({ json: [{ id: '/assets/helpbox-logo.png', name: 'Zoe', email: 'zoe@example.com' }] })
      if (pathname === '/calls') return route.fulfill({ json: { calls: [call] } })
      const file = fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist))
      await route.fulfill({ path: file }).catch(() => { missing.push(pathname); return route.fulfill({ status: 404 }) })
    })
    const shot = async name => { if (process.env.SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SHOTS}/${site.id}-${name}.png` }) } }
    await page.goto(origin)
    await page.locator('.waiting-calls button').waitFor()
    if (site.logo) {
      await page.locator('.desk-logo').getByAltText(site.logo.alt, { exact: true }).waitFor()
      assert.doesNotMatch(await page.locator('body').innerText(), /Demo/)
    }
    await shot('queue')
    for (const tab of ['Manage Ads', 'Manage Staff']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      await page.locator('.management li').waitFor()
      assert.equal(await page.locator('.coverage td i').count(), tab === 'Manage Staff' ? 35 : 0)
      // The title announces a waiting call on the queue only.
      assert.equal(await page.title(), title)
      await shot(tab.replace(' ', ''))
    }
    await page.setViewportSize({ width: 320, height: 740 })
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth)
    await shot('phone')
    assert.deepEqual(missing, [])
  } finally { await browser.close() }
})

test('a waiting call rings on every desk page and in a hidden browser tab', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 1280, height: 840 } })
    page.setDefaultTimeout(15000)
    await page.addInitScript(() => {
      window.ringPlaying = () => [...document.querySelectorAll('audio')].some(audio => !audio.paused && audio.src.includes('pending-ring'))
      window.hide = hidden => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' })
        document.dispatchEvent(new Event('visibilitychange'))
      }
    })
    const call = { room: roomPrefix + crypto.randomUUID(), joinedAt: Date.now() }
    let calls = []
    let away = '0'
    await page.route('**/*', route => {
      const { pathname, searchParams } = new URL(route.request().url())
      if (pathname === '/staff-session') {
        if (route.request().method() === 'PUT') away = searchParams.get('away')
        return route.fulfill({ status: 204, headers: { 'X-Staff-Away': away } })
      }
      if (pathname === '/manage') return route.fulfill({ json: { superstaff: true } })
      if (pathname.startsWith('/manage/')) return route.fulfill({ json: [] })
      if (pathname === '/calls') return route.fulfill({ json: { calls } })
      return route.fulfill({ path: fileURLToPath(new URL(pathname.startsWith('/assets/') ? pathname.slice(1) : 'index.html', dist)) })
    })
    const rings = expected => page.waitForFunction(value => window.ringPlaying() === value, expected)
    await page.goto(origin)
    for (const tab of ['Manage Ads', 'Manage Staff', 'Answer Calls']) {
      await page.getByRole('button', { name: tab, exact: true }).click()
      await page.getByRole('heading', { name: headings[tab] ?? tab, exact: true }).waitFor()
      for (const hidden of [false, true]) {
        await page.evaluate(value => window.hide(value), hidden)
        calls = [call]
        await rings(true)
        calls = []
        await rings(false)
      }
      await page.evaluate(() => window.hide(false))
    }
    // Switching pages does not cut the ring, and pausing calls from another page does.
    calls = [call]
    await rings(true)
    await page.evaluate(() => {
      window.pauses = 0
      document.querySelector('audio').addEventListener('pause', () => window.pauses++)
    })
    await page.getByRole('button', { name: 'Manage Ads', exact: true }).click()
    await page.getByRole('heading', { name: 'Manage Ads', exact: true }).waitFor()
    assert.equal(await page.evaluate(() => window.pauses), 0)
    await page.getByRole('switch', { name: 'Available' }).click()
    await rings(false)
  } finally { await browser.close() }
})
