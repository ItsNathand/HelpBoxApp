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
  resetPress()
  button.removeAttribute('aria-describedby')
  button.dataset.action = screen
  if (screen === 'call') updateHint(active)
  else button.setAttribute('aria-label', 'Call an agent')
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
  $('#result').classList.toggle('error', Boolean(error))
  if (error) {
    $('#title').textContent = call.agent ? 'Call interrupted' : 'Unable to connect'
    $('#detail').textContent = error
  } else {
    $('#title').textContent = call.agent ? 'Call ended.' : 'Call cancelled.'
    $('#detail').textContent = call.agent ? 'Have a great day' : 'Press the button to call again.'
  }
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
    $('#promo').hidden = Boolean(call.agent)
    $('#audio-only').hidden = !call.agent || !$('#remote').hidden
    $('#self-status').hidden = !call.agent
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
      $('#audio-only').hidden = !publication.isMuted
    }
  })
  function agentVideo(publication, peer, visible) {
    if (peer !== call.agent || publication.kind !== 'video') return
    $('#remote').hidden = !visible
    $('#audio-only').hidden = visible
  }
  on(events.TrackUnsubscribed, (track, publication, peer) => {
    track.detach()
    agentVideo(publication, peer, false)
  })
  on(events.TrackMuted, (publication, peer) => agentVideo(publication, peer, false))
  on(events.TrackUnmuted, (publication, peer) => agentVideo(publication, peer, true))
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
  $('#audio-only').hidden = $('#remote').hidden = $('#local').hidden = $('#mic').hidden = true
  $('#camera').hidden = $('#promo').hidden = false
  $('#camera').textContent = 'Starting camera…'
  status('Waiting for an agent', 'Connecting')
  show('call')
  // Join the queue independently of device permissions and startup times.
  call.joined = joinRoom(call).catch(() => finish(call, 'The service is unavailable. Please try again.'))
  void publishDevice(call, 'audio')
  void publishDevice(call, 'video')
}

function updateHint(call) {
  const blocked = call.room?.canPlaybackAudio === false
  const scanReady = call.agent && call.camera
  $('#hint').hidden = !blocked && !call.agent
  $('#tap').textContent = blocked ? 'Press for sound' : call.agent ? 'Press to end call' : ''
  $('#hold').textContent = blocked ? 'Hold to end call' : scanReady ? 'Hold to scan a document' : ''
  $('.action-arrow').src = blocked ? '/soft-chevron.svg' : '/soft-chevron-red.svg'
  if (mode === 'call') {
    button.setAttribute('aria-label', blocked ? 'Enable sound' : call.agent ? 'End call' : 'Cancel call')
    button.setAttribute('aria-describedby', 'hint')
    button.dataset.action = blocked ? 'sound' : 'call'
  }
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

function resetPress() {
  heldAt = undefined
  button.classList.remove('holding')
}
function press() {
  heldAt = performance.now()
  if (mode === 'scan' || (mode === 'call' && $('#hold').textContent)) {
    button.classList.add('holding')
  }
}
button.onpointerdown = event => {
  if (event.isPrimary && event.button === 0) {
    button.setPointerCapture(event.pointerId)
    press()
  }
}
button.onpointercancel = resetPress
button.onblur = resetPress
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
  resetPress()
  operate(held)
}
window.addEventListener('pagehide', () => { if (active) finish(active) })

function scan() {
  show('scan')
  $('#review').textContent = 'Fit the whole document in the frame'
  button.setAttribute('aria-describedby', 'notice')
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
  button.dataset.action = 'send'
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
    $('#hold').textContent = 'Document sent'
    setTimeout(() => { if (active === call) updateHint(call) }, 2500)
  } catch {
    if (active !== call) return
    $('#review').textContent = 'Photo not sent'
    $('#notice').textContent = 'Press to retry · Hold to cancel'
  } finally {
    call.sending = false
  }
}
