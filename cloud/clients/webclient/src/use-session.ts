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
  const [leavePrompt, setLeavePrompt] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const activeSession = useRef<Session | null>(null)
  const cancelRequested = useRef(false)
  const finishRef = useRef<(result: CallResult) => void>(() => {})

  useEffect(() => {
    const onPopState = () => {
      if (!activeSession.current) return
      setLeavePrompt(true)
      history.pushState(null, '', callUrl(activeSession.current.room_name, role).pathname)
    }
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('popstate', onPopState)
      pending.current?.abort()
      releaseConnectionChime()
    }
  }, [role])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    return connect(code)
  }

  async function connect(input: string, answer = false) {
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
          setMessage(t.callUnavailable)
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
      history.pushState(null, '', callUrl(result.room_name, role).pathname)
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
  }

  const finish = useCallback((incoming: CallResult) => {
    const result: CallResult = cancelRequested.current && incoming === 'failed' ? 'ended' : incoming
    if (cancelRequested.current && incoming === 'failed') cancelRequested.current = false
    activeSession.current = null
    releaseConnectionChime()
    updateScreen(() => {
      setSession(null)
      setCode(result === 'failed' ? session?.room_name || '' : '')
      setMode(isAgent || result === 'failed' ? 'join' : 'start')
      setMessage(t[result])
      // A retry uses the same room, so refreshing must keep its invitation.
      if (!(config.demoClient && result === 'failed')) history.replaceState(null, '', '/')
    })
  }, [isAgent, session])
  useEffect(() => { finishRef.current = finish }, [finish])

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
    setLeavePrompt(false)
    cancelRequested.current = true
    finishRef.current('ended')
    window.setTimeout(() => { cancelRequested.current = false }, 1000)
  }

  return { session, mode, code, busy, message, leavePrompt, stayOnCall, cancelCall, setCode, submit, answer: (room: string) => connect(room, true), finish, toggleMode }
}

export type SessionController = ReturnType<typeof useSession>
