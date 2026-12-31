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

// One long note that eases out: [frequency, level, length].
// The higher parts fade first, so it starts bright and ends soft.
const note = [
  [880, 0.2, 4], [1760, 0.06, 2.4], [2640, 0.02, 1.2],
]
// Falls steadily, then ever more gently, down to silence.
const easeOut = Float32Array.from({ length: 128 }, (_, i) => (1 - i / 127) ** 2.2)

function playPart(audio: AudioContext, frequency: number, level: number, length: number) {
  const tone = audio.createOscillator()
  const envelope = audio.createGain()
  const start = audio.currentTime + 0.01
  tone.frequency.value = frequency
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(level, start + 0.015)
  envelope.gain.setValueCurveAtTime(easeOut.map(step => step * level), start + 0.016, length - 0.016)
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
  const [longest] = note.map(([frequency, level, length]) => playPart(audio, frequency, level, length))
  longest.onended = () => {
    if (context === audio) releaseConnectionChime()
  }
}
