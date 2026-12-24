let context: AudioContext | undefined

export function releaseConnectionChime() {
  const audio = context
  context = undefined
  if (audio && audio.state !== 'closed') void audio.close().catch(() => {})
}

// Browsers allow audio to start during the call button gesture.
export function armConnectionChime() {
  releaseConnectionChime()
  try {
    context = new AudioContext()
    if (context.state !== 'running') void context.resume().catch(() => {})
  } catch {
    // Sound is optional when the browser restricts Web Audio.
  }
}

// One struck bell, like a phone notification: [frequency, level, length].
// The higher parts fade first, which gives the strike its bright start.
const bell = [
  [880, 0.2, 1.3], [1760, 0.09, 0.7], [2640, 0.035, 0.35], [4750, 0.02, 0.12],
]

function playPart(audio: AudioContext, frequency: number, level: number, length: number) {
  const tone = audio.createOscillator()
  const envelope = audio.createGain()
  const start = audio.currentTime + 0.01
  tone.frequency.value = frequency
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(level, start + 0.004)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + length)
  tone.connect(envelope).connect(audio.destination)
  tone.start(start)
  tone.stop(start + length)
  return tone
}

export async function playConnectionChime() {
  const audio = context
  if (!audio) return
  // Phones can suspend audio while the caller waits or allows the camera.
  if (audio.state !== 'running') await audio.resume().catch(() => {})
  if (context !== audio || audio.state !== 'running') return
  const [longest] = bell.map(([frequency, level, length]) => playPart(audio, frequency, level, length))
  longest.onended = () => {
    if (context === audio) releaseConnectionChime()
  }
}
