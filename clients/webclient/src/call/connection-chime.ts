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

function playNote(audio: AudioContext, start: number, frequency: number, level: number) {
  const tone = audio.createOscillator()
  const envelope = audio.createGain()
  tone.frequency.value = frequency
  envelope.gain.setValueAtTime(0, start)
  envelope.gain.linearRampToValueAtTime(level, start + 0.018)
  envelope.gain.exponentialRampToValueAtTime(level * 0.35, start + 0.11)
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.39)
  envelope.gain.linearRampToValueAtTime(0, start + 0.41)
  tone.connect(envelope).connect(audio.destination)
  tone.start(start)
  tone.stop(start + 0.41)
  return tone
}

export function playConnectionChime(agentPresent: boolean) {
  const audio = context
  if (!audio || audio.state !== 'running') return
  // Leave room for the first words of a live conversation.
  const level = agentPresent ? 0.032 : 0.055
  const start = audio.currentTime + 0.01
  playNote(audio, start, 440, level)
  const last = playNote(audio, start + 0.14, 659.25, level * 0.8)
  last.onended = () => {
    if (context === audio) releaseConnectionChime()
  }
}
