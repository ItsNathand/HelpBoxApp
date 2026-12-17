const $ = selector => document.querySelector(selector)
const button = $('#start')
let mode = 'home'
let heldAt
const canvas = $('canvas')
let active
let reset

function show(screen) {
  clearTimeout(reset)
  for (const section of document.querySelectorAll('main > section')) {
    section.hidden = section.id !== screen
  }
  mode = screen
  heldAt = undefined
  button.setAttribute('aria-label', screen === 'call' ? 'End call' : 'Call an agent')
  button.focus({ preventScroll: true })
}

function clearScan() {
  $('#viewfinder').srcObject = null
  canvas.width = canvas.height = 0
}

function finish(call, error) {
  if (!call || active !== call) return
  active = null
  call.abort.abort()
  clearScan()
  call.tracks?.forEach(track => track.stop())
  call.room?.disconnect()
  for (const media of document.querySelectorAll('video,audio')) media.srcObject = null
  $('#name').textContent = ''
  $('#mark').classList.toggle('error', Boolean(error))
  $('#mark').textContent = error ? '!' : '✓'
  $('#title').textContent = error ? 'Unable to connect' : 'Call ended.'
  $('#detail').textContent = error || 'Take care.'
  show('result')
  reset = setTimeout(() => show('home'), error ? 15000 : 5000)
}

function status(name, badge) {
  $('#name').textContent = name
  $('#badge').textContent = badge
  $('#badge').classList.toggle('online', badge === 'Connected')
}

function bindRoom(call) {
  const { room } = call
  const { RoomEvent: events } = LivekitClient
  const on = (event, handler) => room.on(event, (...args) => {
    if (active === call) handler(...args)
  })
  call.update = () => {
    call.agent = [...room.remoteParticipants.values()].find(p => p.attributes.role === 'agent')
    updateHint(call)
    if (call.agent) status(call.agent.name || 'Agent', 'Connected')
    else status('Waiting for an agent', 'Connecting')
  }
  on(events.ParticipantConnected, call.update)
  on(events.ParticipantAttributesChanged, call.update)
  on(events.ParticipantDisconnected, peer => {
    if (peer === call.agent) finish(call)
  })
  on(events.Disconnected, () => finish(call, 'Connection lost. Please try again.'))
  on(events.Reconnecting, () => status('Restoring your call', 'Reconnecting'))
  on(events.Reconnected, call.update)
  on(events.TrackSubscribed, (track, publication, peer) => {
    if (peer.attributes.role !== 'agent') return
    if (track.kind === 'audio') track.attach($('#audio'))
    if (track.kind === 'video') {
      track.attach($('#remote'))
      $('#remote').hidden = Boolean(publication.isMuted)
      $('#promo').hidden = true
    }
  })
  on(events.TrackUnsubscribed, track => track.detach())
  on(events.TrackUnmuted, (publication, peer) => {
    if (peer === call.agent && publication.kind === 'video') $('#remote').hidden = false
  })
  on(events.AudioPlaybackStatusChanged, () => { updateHint(call) })
}

async function joinRoom(call) {
  const response = await fetch('/calls', { method: 'POST', signal: call.abort.signal })
  if (!response.ok) throw new Error()
  const { url, token } = await response.json()
  if (active !== call) return
  const room = call.room = new LivekitClient.Room()
  bindRoom(call)
  await room.connect(url, token)
  if (active !== call) return room.disconnect()
  call.update()
}

async function publishDevice(call, kind) {
  let track
  try {
    track = await (kind === 'audio'
      ? LivekitClient.createLocalAudioTrack()
      : LivekitClient.createLocalVideoTrack())
    if (active !== call) return track.stop()
    call.tracks.push(track)
    if (kind === 'video') {
      track.attach($('#local'))
      $('#local').hidden = false
      $('#camera').hidden = true
      call.camera = true
      updateHint(call)
    }
    await call.joined
    if (active !== call) return
    await call.room.localParticipant.publishTrack(track)
  } catch {
    track?.stop()
    if (active !== call) return
    if (kind === 'video') {
      call.camera = false
      $('#local').hidden = true
      $('#camera').hidden = false
      $('#camera').textContent = 'Camera off'
    } else {
      $('#mic').hidden = false
    }
    updateHint(call)
  }
}

function start() {
  if (active) return
  const call = active = { abort: new AbortController(), tracks: [] }
  $('#remote').hidden = $('#local').hidden = $('#mic').hidden = true
  $('#camera').hidden = $('#promo').hidden = false
  $('#camera').textContent = 'Starting camera…'
  updateHint(call)
  status('Waiting for an agent', 'Connecting')
  show('call')
  // Join the queue independently of device permissions and startup times.
  call.joined = joinRoom(call).catch(() => finish(call, 'The service is unavailable. Please try again.'))
  void publishDevice(call, 'audio')
  void publishDevice(call, 'video')
}

function updateHint(call) {
  $('#hint').textContent = call.room?.canPlaybackAudio === false
    ? 'Press for sound · Hold to end'
    : call.agent && call.camera ? 'Press to end call\nHold to scan a document' : 'Press to end call'
}

function operate(held) {
  if (!active) return start()
  if (mode === 'scan') {
    if (active.sending) return
    if (held) {
      clearScan()
      show('call')
      return
    }
    return canvas.hidden ? capture() : send()
  }
  if (active.room?.canPlaybackAudio === false) {
    if (!held) return active.room.startAudio().catch(() => {})
  } else if (held && active.agent) {
    if (!active.camera) return
    return scan()
  }
  finish(active)
}

function press() { heldAt = performance.now() }
button.onpointerdown = event => {
  if (event.isPrimary && event.button === 0) {
    button.setPointerCapture(event.pointerId)
    press()
  }
}
button.onpointercancel = () => { heldAt = undefined }
button.oncontextmenu = event => event.preventDefault()
button.onkeydown = event => {
  if (!['Enter', ' '].includes(event.key)) return
  event.preventDefault()
  if (!event.repeat) press()
}
button.onkeyup = event => {
  if (['Enter', ' '].includes(event.key) && heldAt !== undefined) button.click()
}
button.onclick = event => {
  if (event.detail && heldAt === undefined) return
  const held = performance.now() - heldAt >= 800
  heldAt = undefined
  operate(held)
}
window.addEventListener('pagehide', () => { if (active) finish(active) })

function scan() {
  show('scan')
  $('#review').textContent = 'Hold your document up to the camera'
  button.setAttribute('aria-label', 'Capture document')
  $('#viewfinder').srcObject = $('#local').srcObject
  $('#viewfinder').hidden = false
  canvas.hidden = true
  $('#notice').textContent = 'Press to capture · Hold to cancel'
}

function capture() {
  const video = $('#viewfinder')
  if (!video.videoWidth) return
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  canvas.getContext('2d').drawImage(video, 0, 0)
  video.hidden = true
  canvas.hidden = false
  $('#review').textContent = 'Send this photo to the agent?'
  button.setAttribute('aria-label', 'Send document')
  $('#notice').textContent = 'Press to send · Hold to cancel'
}

async function send() {
  const call = active
  call.sending = true
  $('#notice').textContent = 'Sending…'
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
    if (active !== call) return
    if (!blob) throw new Error()
    await call.room.localParticipant.sendFile(new File([blob], 'document.jpg', { type: blob.type }), {
      topic: 'helpbox-files', destinationIdentities: [call.agent.identity],
    })
    if (active !== call) return
    clearScan()
    show('call')
    $('#hint').textContent = 'Document sent · Press to end call'
    setTimeout(() => { if (active === call) updateHint(call) }, 2500)
  } catch {
    if (active !== call) return
    $('#notice').textContent = 'Transfer failed. Please try again.'
  } finally {
    call.sending = false
  }
}
