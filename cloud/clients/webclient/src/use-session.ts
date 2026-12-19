import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { flushSync } from 'react-dom'
import { armConnectionChime, releaseConnectionChime } from './call/connection-chime.ts'
import { callUrl, rooms } from './call-url.ts'
import { config } from './config.ts'
import { t } from './labels.ts'
import { parseSession } from './session.ts'
import type { CallResult, Session } from './session.ts'
import type { CallRole } from './rooms.ts'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown
}

function updateScreen(update: () => void) {
  const startViewTransition = (document as ViewTransitionDocument).startViewTransition
  if (!startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  startViewTransition.call(document, () => flushSync(update))
}

export function useSession(role: CallRole, accessToken?: string) {
  const isAgent = role === 'agent'
  const [invitedRoom] = useState(() => rooms.fromUrl(new URL(location.href)))
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<'start' | 'join'>(isAgent || invitedRoom ? 'join' : 'start')
  const [code, setCode] = useState(invitedRoom)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [completionMs, setCompletionMs] = useState(30_000)
  const [leavePrompt, setLeavePrompt] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const activeSession = useRef<Session | null>(null)

  const promptOnRefresh = useCallback((event: BeforeUnloadEvent) => {
    if (!activeSession.current || isAgent) return
    event.preventDefault()
    event.returnValue = ''
  }, [isAgent])

  const recordDeparture = useCallback((ended = false) => {
    const current = activeSession.current
    if (!current || !(config.demoClient || config.demoStaff)) return
    void fetch(ended ? '/call-departure?ended=1' : '/call-departure', {
      method: 'POST', keepalive: true,
      headers: { Authorization: 'Bearer ' + current.participant_token },
    }).catch(() => { /* LiveKit still cleans up the room after disconnection. */ })
  }, [])

  useEffect(() => {
    const onPageHide = () => recordDeparture()
    const onPopState = () => {
      if (!activeSession.current) return
      setLeavePrompt(true)
      history.pushState({ inCall: true }, '', callUrl(activeSession.current.room_name, role).pathname)
    }
    window.addEventListener('beforeunload', promptOnRefresh)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('beforeunload', promptOnRefresh)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('popstate', onPopState)
      pending.current?.abort()
      releaseConnectionChime()
    }
  }, [role, recordDeparture, promptOnRefresh])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    return connect(code)
  }

  const connect = useCallback(async (input: string, answer = false) => {
    if (pending.current) return
    const room = rooms.fromInput(input, location.origin)
    if ((isAgent || mode === 'join') && !room) {
      setMessage(t.invalid)
      return
    }
    if (!isAgent && config.connectionChime) armConnectionChime()
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/token', {
        method: 'POST', cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        headers: {
          'Content-Type': 'application/json',
          ...(isAgent && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          ...(isAgent || mode === 'join' ? { room_name: room } : {}),
          ...(answer ? { answer: true } : {}),
          room_prefix: config.roomPrefix,
          participant_name: isAgent ? t.agentName : t.clientName,
          role,
        }),
      })
      if (!response.ok) {
        releaseConnectionChime()
        if (config.demoClient && response.status === 410) {
          const { remainingMs } = await response.json()
          if (remainingMs > 0) {
            setCompletionMs(remainingMs)
            setMode('start')
            setMessage(t.ended)
          } else {
            // Revalidate the invitation if it expired between navigation and joining.
            window.location.replace(location.pathname)
          }
          return
        }
        if (response.status === 409) {
          setMessage(navigator.language.startsWith('fr') ? 'Cet appel n’est plus disponible.' : 'This call is no longer available.')
          return
        }
        setMessage(response.status === 400 ? t.invalid : response.status === 401 && isAgent
          ? (document.documentElement.lang === 'fr' ? 'Session expirée. Reconnectez-vous.' : 'Your session expired. Please sign in again.')
          : t.failed)
        return
      }
      const result = parseSession(await response.json(), rooms.isRoom)
      if (controller.signal.aborted) return
      const path = callUrl(result.room_name, role).pathname
      if (location.pathname !== path || !history.state?.inCall) history.pushState({ inCall: true }, '', path)
      activeSession.current = result
      // Keep the demo loader on screen while the lazy call bundle loads.
      // A deferred view transition would clear busy before mounting the fallback.
      if (config.demoClient && !isAgent) setSession(result)
      else updateScreen(() => setSession(result))
    } catch {
      if (!controller.signal.aborted) {
        releaseConnectionChime()
        setMessage(t.failed)
      }
    } finally {
      if (pending.current === controller) pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }, [accessToken, isAgent, mode, role])

  useEffect(() => {
    if (!config.demoClient || isAgent || !invitedRoom || mode !== 'join') return
    // Let the initial effect cleanup cancel the scheduled request before it starts.
    const timer = window.setTimeout(() => void connect(invitedRoom), 0)
    return () => window.clearTimeout(timer)
  }, [connect, invitedRoom, isAgent, mode])

  const finish = useCallback((result: CallResult, peerLeft = false) => {
    if (!activeSession.current) return
    if (!peerLeft) recordDeparture(result === 'ended')
    setLeavePrompt(false)
    activeSession.current = null
    releaseConnectionChime()
    updateScreen(() => {
      setSession(null)
      setCode(result === 'failed' ? session?.room_name || '' : '')
      setMode(isAgent || result === 'failed' ? 'join' : 'start')
      setCompletionMs(30_000)
      setMessage(t[result])
      // A retry uses the same room, so refreshing must keep its invitation.
      if (!(config.demoClient && result === 'failed')) history.replaceState(null, '', '/')
    })
  }, [isAgent, session, recordDeparture])

  function toggleMode() {
    updateScreen(() => {
      setMode(mode === 'start' ? 'join' : 'start')
      if (mode === 'join') history.replaceState(null, '', '/')
      setMessage('')
    })
  }

  function stayOnCall() {
    setLeavePrompt(false)
  }

  function cancelCall() {
    finish('ended')
  }

  return { session, completionMs, mode, code, busy, message, leavePrompt, stayOnCall, cancelCall, setCode, submit, answer: (room: string) => connect(room, true), finish, toggleMode }
}

export type SessionController = ReturnType<typeof useSession>
