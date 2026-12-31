import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { anySignal, timeoutSignal } from './abort-signal.ts'
import { armConnectionChime, releaseConnectionChime } from './call/connection-chime.ts'
import { callUrl, rooms } from './call-url.ts'
import { config } from './config.ts'
import { locale, t } from './labels.ts'
import { stripLanguagePrefix, withLanguagePrefix } from './language.ts'
import { parseSession } from './session.ts'
import type { CallResult, Session } from './session.ts'
import type { CallRole } from './rooms.ts'
import { clearRecap, readRecap } from './recap.ts'

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => unknown
}

export const readerPages = ['/accessibility', '/terms']

function updateScreen(update: () => void, animate = !config.demoClient && !config.demoStaff) {
  const startViewTransition = (document as ViewTransitionDocument).startViewTransition
  if (!animate || !startViewTransition || document.documentElement.hasAttribute('data-less-motion')
    || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  startViewTransition.call(document, () => flushSync(update))
}

// Lets a refreshed staff page return to the call it was on.
const staffCallKey = 'helpbox.staff.call'

export function useSession(role: CallRole, accessToken?: string, onExpired?: () => void) {
  const isAgent = role === 'agent'
  const missingCall = config.demoClient && !isAgent && document.getElementById('root')?.hasAttribute('data-missing-call')
  const [invitedRoom] = useState(() => missingCall ? '' : rooms.fromUrl(new URL(location.href)))
  const [session, setSession] = useState<Session | null>(null)
  const [resuming, setResuming] = useState(() => Boolean(config.demoStaff && isAgent && sessionStorage.getItem(staffCallKey)))
  const [mode, setMode] = useState<'start' | 'join'>(isAgent || invitedRoom ? 'join' : 'start')
  const [pagePath, setPagePath] = useState(() => missingCall ? '/missing' : config.demoClient && !isAgent ? stripLanguagePrefix(location.pathname) : '/')
  const [code, setCode] = useState(invitedRoom)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [endedRoom, setEndedRoom] = useState('')
  useEffect(() => {
    if (!config.demoStaff || message !== t.callEndedTitle) return
    const timeout = window.setTimeout(() => setMessage(''), 5000)
    return () => window.clearTimeout(timeout)
  }, [message])
  const [recap, setRecap] = useState('')
  const [completionMs, setCompletionMs] = useState(30_000)
  const [leavePrompt, setLeavePrompt] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const activeSession = useRef<Session | null>(null)
  const leavingHome = useRef(false)

  const showPage = useCallback((path: string) => {
    updateScreen(() => {
      setPagePath(path)
      setCode('')
      setMode('start')
      setMessage('')
      window.scrollTo(0, 0)
    }, true)
  }, [])

  // Keep the room URL on refresh. The reader occupies one history entry
  // so Back dismisses it without disconnecting LiveKit.
  const returnToCall = useCallback(() => {
    if (activeSession.current && history.state?.reader) history.back()
  }, [])

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    // Brands with their own help center link to another site.
    if (event.currentTarget.origin !== location.origin) return
    if (!config.demoClient || isAgent || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const path = stripLanguagePrefix(event.currentTarget.pathname)
    const browserPath = withLanguagePrefix(path)
    if (busy) return
    if (session) {
      if (readerPages.includes(path)) {
        const state = { inCall: true, reader: path }
        if (history.state?.reader) history.replaceState(state, '')
        else history.pushState(state, '')
        showPage(path)
      } else returnToCall()
      return
    }
    if (location.pathname !== browserPath) {
      if (pagePath === '/missing' || stripLanguagePrefix(location.pathname).startsWith('/call/')) {
        history.replaceState(null, '', withLanguagePrefix('/'))
      }
      if (location.pathname !== browserPath) history.pushState({ fromApp: true }, '', browserPath)
    }
    if (path === pagePath && !message) window.scrollTo(0, 0)
    else showPage(path)
  }

  // The logo leads home from every screen. A live call asks before it ends.
  function goHome(event: MouseEvent<HTMLAnchorElement>) {
    if (!session) return navigate(event)
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    returnToCall()
    leavingHome.current = true
    setLeavePrompt(true)
  }

  const promptOnRefresh = useCallback((event: BeforeUnloadEvent) => {
    if (!activeSession.current || isAgent) return
    event.preventDefault()
    event.returnValue = ''
  }, [isAgent])

  // The token supplied at join expires during longer calls.
  const refreshToken = useCallback((token: string) => {
    if (activeSession.current) activeSession.current = { ...activeSession.current, participant_token: token }
  }, [])

  const recordDeparture = useCallback((ended = false) => {
    const current = activeSession.current
    if (!current || !(config.demoClient || config.demoStaff)) return
    return fetch(ended ? '/call-departure?ended=1' : '/call-departure', {
      method: 'POST', keepalive: true, signal: timeoutSignal(12000),
      headers: { Authorization: 'Bearer ' + current.participant_token },
    }).then(response => response.ok, () => false)
  }, [])

  useEffect(() => {
    const onPageHide = () => { void recordDeparture() }
    const onPopState = () => {
      if (!activeSession.current) {
        const path = stripLanguagePrefix(location.pathname)
        if (config.demoClient && !isAgent && !pending.current && ['/', '/help', ...readerPages].includes(path)) {
          showPage(path)
        }
        return
      }
      if (config.demoClient && !isAgent && history.state?.inCall &&
          location.pathname === callUrl(activeSession.current.room_name, role).pathname) {
        const reader = history.state.reader
        showPage(readerPages.includes(reader) ? reader : '/')
        return
      }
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
  }, [role, recordDeparture, promptOnRefresh, isAgent, showPage])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pagePath === '/missing') {
      history.replaceState(null, '', withLanguagePrefix('/'))
      setPagePath('/')
    }
    return connect(code)
  }

  const connect = useCallback(async (input: string, answer = false, resume = false) => {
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
        signal: anySignal([controller.signal, timeoutSignal(20000)]),
        headers: {
          'Content-Type': 'application/json',
          ...(isAgent && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          ...(isAgent || mode === 'join' ? { room_name: room } : {}),
          ...(answer ? { answer: true } : {}),
          ...(resume ? { resume: true } : {}),
          room_prefix: config.roomPrefix,
          participant_name: isAgent ? t.agentName : t.clientName,
          role,
        }),
      })
      if (!response.ok) {
        releaseConnectionChime()
        if (resume && response.status < 500) sessionStorage.removeItem(staffCallKey)
        if (response.status === 401 && isAgent && onExpired) {
          onExpired()
          return
        }
        if (config.demoClient && response.status === 410) {
          const { remainingMs } = await response.json()
          if (remainingMs > 0) {
            setCompletionMs(remainingMs)
            setRecap(readRecap(room))
            setMode('start')
            setMessage(t.ended)
          } else {
            setMode('start')
            setCode('')
            setPagePath('/missing')
          }
          return
        }
        if (response.status === 409) {
          setMessage(locale === 'fr' ? 'Cet appel n’est plus disponible.'
            : locale === 'es' ? 'Esta llamada ya no está disponible.'
            : locale === 'de' ? 'Dieser Anruf ist nicht mehr verfügbar.'
            : locale === 'pl' ? 'Ta rozmowa nie jest już dostępna.'
            : 'This call is no longer available.')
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
      if (config.demoStaff && isAgent) sessionStorage.setItem(staffCallKey, result.room_name)
      // Keep the demo loader on screen while the lazy call bundle loads.
      // A deferred view transition would clear busy before mounting the fallback.
      if (config.demoClient && !isAgent) {
        setPagePath('/')
        setSession(result)
      } else updateScreen(() => setSession(result))
    } catch {
      if (!controller.signal.aborted) {
        releaseConnectionChime()
        setMessage(t.failed)
      }
    } finally {
      if (pending.current === controller) pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }, [accessToken, isAgent, mode, role, onExpired])

  useEffect(() => {
    if (!config.demoClient || isAgent || !invitedRoom || mode !== 'join') return
    // Let the initial effect cleanup cancel the scheduled request before it starts.
    const timer = window.setTimeout(() => void connect(invitedRoom), 0)
    return () => window.clearTimeout(timer)
  }, [connect, invitedRoom, isAgent, mode])

  useEffect(() => {
    const room = config.demoStaff && isAgent && sessionStorage.getItem(staffCallKey)
    if (!room || activeSession.current) return
    const timer = window.setTimeout(() => void connect(room, false, true).finally(() => setResuming(false)), 0)
    return () => window.clearTimeout(timer)
  }, [connect, isAgent])

  const finish = useCallback((result: CallResult, peerLeft = false) => {
    const current = activeSession.current
    if (!current) return
    if (!peerLeft) recordDeparture(result === 'ended')
    setLeavePrompt(false)
    activeSession.current = null
    // Refreshing also disconnects, so only an ended call is forgotten.
    if (config.demoStaff && isAgent && result === 'ended') {
      sessionStorage.removeItem(staffCallKey)
      clearRecap()
    }
    leavingHome.current = false
    releaseConnectionChime()
    updateScreen(() => {
      setSession(null)
      setPagePath('/')
      if (config.demoClient) window.scrollTo(0, 0)
      if (config.demoStaff && result === 'ended') setEndedRoom(current.room_name)
      setCode(result === 'failed' ? current.room_name : '')
      setMode(isAgent || result === 'failed' ? 'join' : 'start')
      setCompletionMs(30_000)
      setRecap(result === 'ended' ? readRecap(current.room_name) : '')
      setMessage(config.demoStaff && result === 'ended' ? t.callEndedTitle : t[result])
      // A retry uses the same room, so refreshing must keep its invitation.
      if (!(config.demoClient && result === 'failed')) history.replaceState(null, '', withLanguagePrefix('/'))
    })
  }, [isAgent, recordDeparture])

  const returnHome = useCallback(() => {
    history.replaceState(null, '', withLanguagePrefix('/'))
    showPage('/')
  }, [showPage])

  function closePage() {
    if (session) returnToCall()
    else if (history.state?.fromApp) history.back()
    else returnHome()
  }

  function toggleMode() {
    updateScreen(() => {
      setMode(mode === 'start' ? 'join' : 'start')
      if (mode === 'join') history.replaceState(null, '', withLanguagePrefix('/'))
      setMessage('')
    })
  }

  async function endStaffCall() {
    const current = activeSession.current
    if (!current || !config.demoStaff || !isAgent) return false
    const saved = await recordDeparture(true)
    if (activeSession.current?.room_name !== current.room_name) return true
    if (!saved) return false
    // The server already notified the passenger. Don't send another departure.
    finish('ended', true)
    return true
  }

  function stayOnCall() {
    leavingHome.current = false
    setLeavePrompt(false)
  }

  function cancelCall() {
    const home = leavingHome.current
    finish('ended')
    // Skip the call-ended screen when the logo was used to leave.
    if (home && !isAgent) returnHome()
  }

  return { resuming, endedRoom, refreshToken, requestEnd: () => setLeavePrompt(true), endStaffCall, clearMessage: () => setMessage(''),
    session, pagePath, navigate, goHome, closePage, returnToCall, returnHome, completionMs, recap, mode, code, busy, message, leavePrompt, stayOnCall, cancelCall, setCode, submit, answer: (room: string) => connect(room, true), finish, toggleMode }
}

export type SessionController = ReturnType<typeof useSession>
