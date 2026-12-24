import { anySignal, timeoutSignal } from '../../webclient/src/abort-signal.ts'
import Icon from '../../webclient/src/Icon.tsx'
import { callTitle } from './call-title.ts'
import { armPendingRing, pendingRingBlocked, startPendingRing, stopPendingRing, subscribePendingRing } from './pending-ring.ts'
import { useEffect, useRef, useState } from 'react'

type WaitingCall = { room: string; joinedAt: number }
const french = navigator.language.startsWith('fr')
const pollMs = 250
const leaveMs = 180

export default function CallQueue({ expired, disabled, answer, endedRoom, wentAway }: {
  wentAway: () => void
  endedRoom: string
  expired: () => void
  disabled: boolean
  answer: (room: string) => Promise<void>
}) {
  const [now, setNow] = useState(Date.now)
  const [calls, setCalls] = useState<WaitingCall[]>()
  const [leaving, setLeaving] = useState<WaitingCall[]>([])
  const [answering, setAnswering] = useState('')
  const [error, setError] = useState('')
  const [ringBlocked, setRingBlocked] = useState(false)
  const callsRef = useRef<WaitingCall[] | undefined>(undefined)

  useEffect(() => {
    if (answering) return
    const controller = new AbortController()
    let timer = 0
    let leaveTimer = 0
    let refreshing = false
    async function refresh() {
      if (refreshing || document.visibilityState !== 'visible') return
      refreshing = true
      const started = Date.now()
      try {
        const response = await fetch('/calls', {
          credentials: 'same-origin', redirect: 'error',
          signal: anySignal([controller.signal, timeoutSignal(12000)]),
          cache: 'no-store',
        })
        if (controller.signal.aborted) return
        if (response.status === 401) {
          expired()
          return
        }
        if (!response.ok) throw new Error('Queue unavailable')
        const data = await response.json()
        if (!Array.isArray(data.calls)) throw new Error('Invalid queue')
        if (controller.signal.aborted) return
        // Another session paused calls, so follow it without waiting for the next check.
        if (data.away) wentAway()
        const next = (data.calls as WaitingCall[]).filter(call => call.room !== endedRoom)
        const previous = callsRef.current || []
        const gone = previous.filter(call => !next.some(item => item.room === call.room))
        setNow(Date.now())
        callsRef.current = next
        setCalls(next)
        setError('')
        if (gone.length) {
          setLeaving(current => [...current.filter(call => !next.some(item => item.room === call.room)), ...gone])
          window.clearTimeout(leaveTimer)
          leaveTimer = window.setTimeout(() => {
            if (!controller.signal.aborted) setLeaving([])
          }, leaveMs)
        } else {
          setLeaving(current => current.filter(call => !next.some(item => item.room === call.room)))
        }
      } catch {
        if (controller.signal.aborted) return
        // Keep the last queue on screen so a brief outage does not wipe waiting calls.
        if (!callsRef.current) setError(french ? 'File indisponible. Nouvelle tentative…' : 'Queue unavailable. Retrying…')
      } finally {
        refreshing = false
      }
      if (!controller.signal.aborted && document.visibilityState === 'visible') {
        timer = window.setTimeout(refresh, Math.max(0, pollMs - (Date.now() - started)))
      }
    }
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      window.clearTimeout(timer)
      void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    void refresh()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
      window.clearTimeout(leaveTimer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [expired, answering, endedRoom, wentAway])

  useEffect(() => {
    if (!calls?.length || error) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [calls?.length, error])

  useEffect(() => {
    if (calls?.length && !answering) startPendingRing()
    else stopPendingRing()
    return () => stopPendingRing()
  }, [calls?.length, answering])

  useEffect(() => {
    const sync = () => setRingBlocked(pendingRingBlocked())
    sync()
    return subscribePendingRing(sync)
  }, [calls?.length, answering])

  useEffect(() => {
    if (!calls?.length || answering) return
    const previous = document.title
    document.title = french ? 'Appel en attente' : 'Incoming call'
    return () => { document.title = previous }
  }, [calls?.length, answering])

  if (error && !calls) return <p role="status">{error}</p>
  if (!calls) return <p role="status">{french ? 'Chargement…' : 'Checking for calls…'}</p>
  const visible = [...calls, ...leaving.filter(call => !calls.some(item => item.room === call.room))]
  if (!visible.length) return <div className="desk-empty" role="status">
    <span><Icon name="Call complete" /></span>
    <h2>{french ? 'Aucun appel en attente' : 'No calls waiting'}</h2>
    <p>{french ? 'Les nouveaux appels apparaîtront ici automatiquement.' : 'New calls will appear here automatically.'}</p>
  </div>
  return <>
    <p className="desk-sr" role="status">{calls.length} {french ? 'en attente' : calls.length === 1 ? 'call waiting' : 'calls waiting'}</p>
    {ringBlocked ? <button type="button" className="desk-ring-unlock" onClick={() => armPendingRing()}>
      {french ? 'Activer la sonnerie' : 'Play ringtone'}
    </button> : <p className="desk-sr" role="status">{french ? 'Sonnerie en cours' : 'Ringing'}</p>}
    <ol className="waiting-calls">
      {visible.map(({ room, joinedAt }) => {
        const seconds = Math.max(0, Math.floor((now - joinedAt) / 1000))
        const gone = !calls.some(call => call.room === room)
        const action = answering === room ? (french ? 'Connexion…' : 'Joining…') : french ? 'Répondre' : 'Answer'
        return <li key={room} data-leaving={gone || undefined}>
          <div><strong>{callTitle(room)}</strong>
            <p className="queue-wait">{french ? 'En attente' : 'Waiting'} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
          </div>
          <button disabled={disabled || Boolean(answering) || gone} onClick={async () => {
            setAnswering(room)
            try { await answer(room) } finally { setAnswering('') }
          }} aria-label={action + ' ' + callTitle(room)}>{action}</button>
        </li>
      })}
    </ol>
  </>
}
