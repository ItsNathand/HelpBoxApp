import { useEffect, useState } from 'react'
import { t } from '../../../shared/src/labels.ts'

export default function WaitTimer({ started }: { started: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])
  const seconds = Math.max(0, Math.floor((now - started) / 1000))
  const elapsed = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  return <span className="wait-timer" role="timer">{t.elapsed} · {elapsed}</span>
}
