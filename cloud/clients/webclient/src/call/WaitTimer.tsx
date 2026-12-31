import { useEffect, useState } from 'react'
import { t } from '../../../shared/src/labels.ts'

export default function WaitTimer({ started, duration, live }: { started: number; duration: number; live: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  const seconds = Math.max(0, Math.floor((now - started) / 1000))
  const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  return <span className="wait-timer" role="timer">
    {live ? `${t.elapsed} · ${elapsed}` : `${t.videoIn} ${Math.max(0, duration / 1000 - seconds)} s`}
  </span>
}
