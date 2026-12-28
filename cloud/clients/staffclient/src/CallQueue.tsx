import Icon from '../../webclient/src/Icon.tsx'
import { callTitle } from './call-title.ts'
import { armPendingRing, pendingRingBlocked, subscribePendingRing } from './pending-ring.ts'
import { useEffect, useState } from 'react'
import { tr } from './staff-text.ts'
import type { CallQueueState } from './use-call-queue.ts'

export default function CallQueue({ queue, disabled }: { queue: CallQueueState; disabled: boolean }) {
  const { calls, leaving, answering, error, answer } = queue
  const [now, setNow] = useState(Date.now)
  const [ringBlocked, setRingBlocked] = useState(false)

  useEffect(() => {
    if (!calls?.length || error) return
    setNow(Date.now())
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [calls, error])

  useEffect(() => {
    const sync = () => setRingBlocked(pendingRingBlocked())
    sync()
    return subscribePendingRing(sync)
  }, [calls?.length, answering])

  useEffect(() => {
    if (!calls?.length || answering) return
    const previous = document.title
    document.title = tr('Incoming call')
    return () => { document.title = previous }
  }, [calls?.length, answering])

  if (error && !calls) return <p role="status">{error}</p>
  if (!calls) return <p role="status">{tr('Checking for calls…')}</p>
  const visible = [...calls, ...leaving.filter(call => !calls.some(item => item.room === call.room))]
  if (!visible.length) return <div className="desk-empty" role="status">
    <span><Icon name="Call complete" /></span>
    <h2>{tr('No calls waiting')}</h2>
    <p>{tr('New calls will appear here automatically.')}</p>
  </div>
  return <>
    <p className="desk-sr" role="status">{calls.length === 1 ? tr('1 call waiting') : tr('{n} calls waiting', calls.length)}</p>
    {ringBlocked ? <button type="button" className="desk-ring-unlock" onClick={() => armPendingRing()}>
      {tr('Play ringtone')}
    </button> : <p className="desk-sr" role="status">{tr('Ringing')}</p>}
    <ol className="waiting-calls">
      {visible.map(({ room, joinedAt }) => {
        const seconds = Math.max(0, Math.floor((now - joinedAt) / 1000))
        const gone = !calls.some(call => call.room === room)
        const action = answering === room ? tr('Joining…') : tr('Answer')
        return <li key={room} data-leaving={gone || undefined}>
          <div><strong>{callTitle(room)}</strong>
            <p className="queue-wait">{tr('Waiting')} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
          </div>
          <button disabled={disabled || Boolean(answering) || gone} onClick={() => answer(room)} aria-label={action + ' ' + callTitle(room)}>{action}</button>
        </li>
      })}
    </ol>
  </>
}
