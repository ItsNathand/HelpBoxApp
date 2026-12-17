export function scheduleWaitingAdRotation(advance: () => void, count: number) {
  if (count < 2) return () => {}
  const timer = globalThis.setInterval(advance, 10_000)
  return () => globalThis.clearInterval(timer)
}
