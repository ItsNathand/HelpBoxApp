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
  if (process.env.PREVIEW) await page.screenshot({path: '/tmp/kiosk-call.png'})
  for (const [width, height] of [[650, 425], [1280, 720], [390, 844]]) {
    await page.setViewportSize({ width, height })
    assert(await page.evaluate(() => {
      const root = document.documentElement
      return root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth
    }), 'Unexpected scroll at ' + width)
  }
  await page.evaluate(() => window.join())
  assert.equal(await page.textContent('#badge'), 'Connected')
  await page.waitForFunction(() => window.published.includes('audio'))
  assert.deepEqual(await page.evaluate(() => window.published), ['audio'])
  await page.evaluate(() => window.enableCamera())
  await page.waitForFunction(() => window.published.includes('video'))
  await page.locator('#start').click({ delay: 900 })
  await page.waitForFunction(() => document.querySelector('#viewfinder').videoWidth)
  await page.click('#start')
  await page.click('#start')
  await page.waitForSelector('#scan', { state: 'hidden' })
  assert.deepEqual(await page.evaluate(() => window.sent), ['image/jpeg', true, 'helpbox-files', 'test-agent'])
  await page.click('#start')
  assert(await page.evaluate(() => window.disconnected && !document.querySelector('#local').srcObject))
  assert.equal(await page.textContent('#title'), 'Call ended.')
  await page.waitForSelector('#home', { timeout: 8000 })
  assert(await page.isVisible('#start'))
  assert.equal(calls, 2)
  console.log('Kiosk flow passed')
} finally {
  app.kill()
  api.close()
  await browser?.close()
}
