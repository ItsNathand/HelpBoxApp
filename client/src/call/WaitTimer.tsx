import { useEffect, useState } from 'react'
import { config } from '../config.ts'
import { t } from '../labels.ts'

export default function WaitTimer({ active = true }: { active?: boolean }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!active) return
    const started = Date.now()
    const interval = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => window.clearInterval(interval)
  }, [active])
  if (!active) return <span className="wait-timer is-skeleton" aria-hidden="true"><span /><span /></span>
  const minutes = Math.floor(seconds / 60)
  const time = config.waitTimeFormat === 'minutes'
    ? minutes === 0 ? '<1 min' : `${minutes} min`
    : `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  return <span className="wait-timer" role="timer"><span>{t.elapsed}</span> {time}</span>
}
