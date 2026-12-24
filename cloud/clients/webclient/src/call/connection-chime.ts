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

// A short rising tune: [start, length, frequency] in seconds and hertz.
const tune = [
  [0, 0.3, 523.25], [0.18, 0.3, 659.25], [0.36, 0.3, 783.99],
  [0.54, 0.45, 1046.5], [0.9, 0.3, 783.99], [1.08, 1.1, 1046.5],
  // A soft low chord under the last note.
  [1.08, 1.1, 523.25], [1.08, 1.1, 659.25],
]
const level = 0.14

function playNote(audio: AudioContext, start: number, length: number, frequency: number) {
  const tone = audio.createOscillator()
  const envelope = audio.createGain()
  const volume = start === 1.08 && frequency < 700 ? level * 0.4 : level
  tone.type = 'triangle'
  tone.frequency.value = frequency
  const at = audio.currentTime + 0.02 + start
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(volume, at + 0.015)
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length)
  tone.connect(envelope).connect(audio.destination)
  tone.start(at)
  tone.stop(at + length)
  return tone
}

export async function playConnectionChime() {
  const audio = context
  if (!audio) return
  // Phones can suspend audio while the caller waits or allows the camera.
  if (audio.state !== 'running') await audio.resume().catch(() => {})
  if (context !== audio || audio.state !== 'running') return
  const notes = tune.map(([start, length, frequency]) => playNote(audio, start, length, frequency))
  notes[notes.length - 1].onended = () => {
    if (context === audio) releaseConnectionChime()
  }
}
