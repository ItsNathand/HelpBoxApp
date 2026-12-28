import { useCallback, useEffect, useRef, useState } from 'react'
import { anySignal, timeoutSignal } from '../../webclient/src/abort-signal.ts'
import { startPendingRing, stopPendingRing } from './pending-ring.ts'
import { tr } from './staff-text.ts'

export type WaitingCall = { room: string; joinedAt: number }
const visibleMs = 250
// A hidden tab must still ring. Browsers slow its timers to about one second anyway.
const hiddenMs = 1000
const leaveMs = 180

const sameCalls = (a: WaitingCall[], b: WaitingCall[]) =>
  a.length === b.length && a.every((call, i) => call.room === b[i].room && call.joinedAt === b[i].joinedAt)

// Lives above the desk pages, so a waiting call rings on every one of them.
export function useCallQueue({ enabled, expired, answer: join, endedRoom, wentAway }: {
  enabled: boolean
  wentAway: () => void
  endedRoom: string
  expired: () => void
  answer: (room: string) => Promise<void>
}) {
  const [calls, setCalls] = useState<WaitingCall[]>()
  const [leaving, setLeaving] = useState<WaitingCall[]>([])
  const [answering, setAnswering] = useState('')
  const [error, setError] = useState('')
  const callsRef = useRef<WaitingCall[] | undefined>(undefined)

  useEffect(() => {
    if (!enabled || answering) return
    const controller = new AbortController()
    let timer = 0
    let leaveTimer = 0
    let refreshing = false
    async function refresh() {
      if (refreshing) return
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
        callsRef.current = next
        // Keep the same list when nothing changed, so the open page does not render again.
        setCalls(current => current && sameCalls(current, next) ? current : next)
        setError('')
        if (gone.length) {
          setLeaving(current => [...current.filter(call => !next.some(item => item.room === call.room)), ...gone])
          window.clearTimeout(leaveTimer)
          leaveTimer = window.setTimeout(() => {
            if (!controller.signal.aborted) setLeaving([])
          }, leaveMs)
        } else {
          setLeaving(current => current.length ? current.filter(call => !next.some(item => item.room === call.room)) : current)
        }
      } catch {
        if (controller.signal.aborted) return
        // Keep the last queue on screen so a brief outage does not wipe waiting calls.
        if (!callsRef.current) setError(tr('Queue unavailable. Retrying…'))
      } finally {
        refreshing = false
      }
      if (!controller.signal.aborted) {
        const pollMs = document.visibilityState === 'visible' ? visibleMs : hiddenMs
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
  }, [enabled, expired, answering, endedRoom, wentAway])

  useEffect(() => {
    if (enabled) return
    callsRef.current = undefined
    setCalls(undefined)
    setLeaving([])
    setError('')
  }, [enabled])

  const ringing = enabled && !answering && Boolean(calls?.length)
  useEffect(() => {
    if (!ringing) return
    startPendingRing()
    return stopPendingRing
  }, [ringing])

  const answer = useCallback(async (room: string) => {
    setAnswering(room)
    try { await join(room) } finally { setAnswering('') }
  }, [join])

  return { calls, leaving, answering, error, answer }
}

export type CallQueueState = ReturnType<typeof useCallQueue>
