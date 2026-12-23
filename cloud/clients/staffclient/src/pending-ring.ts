let player: HTMLAudioElement | undefined
let ringing = false
let blocked = false
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

function ensurePlayer() {
  if (player) return player
  player = new Audio('/assets/pending-ring.mp3')
  player.loop = true
  player.preload = 'auto'
  player.hidden = true
  player.setAttribute('aria-hidden', 'true')
  document.body.append(player)
  player.addEventListener('play', notify)
  player.addEventListener('pause', notify)
  return player
}

function playRing() {
  if (!ringing) return
  const audio = ensurePlayer()
  void audio.play().then(() => {
    blocked = false
    notify()
  }).catch(() => {
    blocked = true
    notify()
  })
}

export function pendingRingBlocked() {
  return ringing && (blocked || !player || player.paused)
}

export function subscribePendingRing(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// Browsers allow audio to start during a click or key press.
export function armPendingRing() {
  try { ensurePlayer() } catch { /* Sound is optional when the browser restricts audio. */ }
  playRing()
}

export function startPendingRing() {
  ringing = true
  playRing()
  notify()
}

export function stopPendingRing() {
  ringing = false
  blocked = false
  if (player) {
    player.pause()
    player.currentTime = 0
  }
  notify()
}

export function releasePendingRing() {
  stopPendingRing()
  if (!player) return
  player.removeAttribute('src')
  player.load()
  player.remove()
  player = undefined
}
