import { chromium } from '../../cloud/node_modules/playwright/index.mjs'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { once } from 'node:events'
import assert from 'node:assert/strict'

let calls = 0
const api = createServer((request, response) => {
  assert.equal(request.method, 'POST')
  assert.equal(request.url, '/calls')
  calls++
  response.writeHead(calls === 1 ? 503 : 201)
  response.end(JSON.stringify({ id: 'test', url: 'wss://example.invalid', token: 'mock' }))
})
api.listen(0, '127.0.0.1')
await once(api, 'listening')
const app = spawn('./target/debug/helpbox-embedded', ['--serve'], {
  env: { ...process.env, HELPBOX_BOX_API_URL: 'http://127.0.0.1:' + api.address().port },
})
let browser
try {
  const url = String((await once(app.stderr, 'data'))[0]).trim()
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/)
  browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
  const page = await browser.newPage({ viewport: { width: 800, height: 520 } })
  page.setDefaultTimeout(6000)
  page.on('pageerror', console.error)
  await page.goto(url)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(calls, 0)
  assert(await page.evaluate(() => {
    const arrow = document.querySelector('.guide img')
    const bounds = arrow.getBoundingClientRect()
    const button = document.querySelector('#start').getBoundingClientRect()
    return arrow.naturalWidth > 0 && bounds.width > 0 &&
      Math.abs(bounds.x + bounds.width / 2 - button.x - button.width / 2) < 1
  }))
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-home.png'})
  await page.click('#start')
  await page.waitForSelector('#result')
  assert.equal(calls, 1)
  // Exercise the real SDK's capture path, replacing only the room transport.
  await page.evaluate(() => {
    const { Room, RoomEvent } = LivekitClient
    const createVideo = LivekitClient.createLocalVideoTrack
    const cameraReady = new Promise(resolve => { window.enableCamera = resolve })
    window.published = []
    window.LivekitClient = { ...LivekitClient,
      createLocalVideoTrack: async () => {
        await cameraReady
        return createVideo()
      },
      Room: class extends Room {
      connect = async () => {
        window.room = this
        this.localParticipant.publishTrack = async track => window.published.push(track.kind)
        this.localParticipant.sendFile = async (file, options) => {
          window.sent = [file.type, file.size > 0, options.topic, ...options.destinationIdentities]
        }
        window.join = () => {
          const peer = { name: 'Sam', attributes: { role: 'agent' }, identity: 'test-agent' }
          this.remoteParticipants.set(peer.identity, peer)
          this.emit(RoomEvent.ParticipantConnected, peer)
        }
      }
      disconnect = async () => { window.disconnected = true }
    } }
  })
  await page.click('#start')
  await page.waitForFunction(() => window.room)
  assert.equal(calls, 2)
  assert(await page.isHidden('#scan'))
  assert(await page.isHidden('#hint'))
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-call.png'})
  for (const [width, height] of [[650, 425], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height })
    assert(await page.evaluate(() => {
      const root = document.documentElement
      const hint = document.querySelector('#hint')
      if (!hint.hidden) {
        const arrow = document.querySelector('.action-arrow').getBoundingClientRect()
        const button = document.querySelector('#start').getBoundingClientRect()
        if (Math.abs(arrow.x + arrow.width / 2 - button.x - button.width / 2) >= 1) return false
      }
      return root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth
    }), 'Unexpected scroll at ' + width)
  }
  await page.evaluate(() => window.join())
  assert.equal(await page.textContent('#badge'), 'Connected')
  assert(await page.isVisible('#self-status'))
  assert.equal(await page.textContent('#self-status'), 'Connected')
  assert(await page.isHidden('#promo'))
  assert(await page.isVisible('#audio-only'))
  assert(await page.isHidden('#hold'))
  await page.waitForFunction(() => window.published.includes('audio'))
  assert.deepEqual(await page.evaluate(() => window.published), ['audio'])
  await page.evaluate(() => window.enableCamera())
  await page.waitForFunction(() => window.published.includes('video'))
  assert.equal(await page.textContent('#hold'), 'Hold to scan a document')
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-portrait.png'})
  await page.setViewportSize({width:800,height:520})
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-connected.png'})
  await page.locator('#start').click({ delay: 900 })
  await page.waitForFunction(() => document.querySelector('#viewfinder').videoWidth)
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-scan.png'})
  await page.locator('#start').click({ delay: 900 })
  assert(await page.isHidden('#scan'))
  assert.equal(await page.evaluate(() => window.sent), undefined)
  await page.locator('#start').click({ delay: 900 })
  await page.waitForFunction(() => document.querySelector('#viewfinder').videoWidth)
  await page.click('#start')
  assert.equal(await page.getAttribute('#start', 'aria-label'), 'Send document')
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-review.png'})
  await page.click('#start')
  await page.waitForSelector('#scan', { state: 'hidden' })
  assert.deepEqual(await page.evaluate(() => window.sent), ['image/jpeg', true, 'helpbox-files', 'test-agent'])
  await page.click('#start')
  assert(await page.evaluate(() => window.disconnected && !document.querySelector('#local').srcObject))
  assert.equal(await page.textContent('#title'), 'Call ended.')
  assert.equal(await page.textContent('#detail'), 'Have a great day')
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-end.png'})
  await page.waitForSelector('#home', { timeout: 8000 })
  assert(await page.isVisible('#start'))
  assert.equal(calls, 2)
  await page.click('#start')
  await page.waitForSelector('#call')
  await page.click('#start')
  assert.equal(await page.textContent('#title'), 'Call cancelled.')
  assert.equal(await page.textContent('#detail'), 'Press the button to call again.')
  console.log('Kiosk flow passed')
} finally {
  app.kill()
  api.close()
  await browser?.close()
}
