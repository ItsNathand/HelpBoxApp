import { useEffect, useState } from 'react'

const graceMs = 10_000
const key = 'helpbox.staff.ready-at'

// Kept for this tab, so a refresh continues the wait instead of restarting or skipping it.
export function startLoginGrace() {
  sessionStorage.setItem(key, String(Date.now() + graceMs))
}

function secondsLeft() {
  const left = Number(sessionStorage.getItem(key)) - Date.now()
  // A clock that was moved back must not hide calls for longer.
  return left > 0 && left <= graceMs ? Math.ceil(left / 1000) : 0
}

// Seconds until a newly signed-in agent starts seeing calls.
export function useLoginGrace() {
  const [seconds, setSeconds] = useState(secondsLeft)
  const waiting = seconds > 0
  useEffect(() => {
    if (!waiting) {
      sessionStorage.removeItem(key)
      return
    }
    const timer = window.setInterval(() => setSeconds(secondsLeft()), 200)
    return () => window.clearInterval(timer)
  }, [waiting])
  return seconds
}
