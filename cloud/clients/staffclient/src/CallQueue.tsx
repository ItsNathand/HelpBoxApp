import { callTitle } from './call-title.ts'
import { useEffect, useState } from 'react'

type WaitingCall = { room: string; joinedAt: number }
const french = navigator.language.startsWith('fr')

export default function CallQueue({ token, disabled, answer }: {
  token: string
  disabled: boolean
  answer: (room: string) => void
}) {
  const [now, setNow] = useState(Date.now)
  const [calls, setCalls] = useState<WaitingCall[]>()
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    let timer: number
    async function refresh() {
      try {
        const response = await fetch('/calls', {
          headers: { Authorization: 'Bearer ' + token },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
          cache: 'no-store',
        })
        if (response.status === 401) {
          setError(french ? 'Vérifiez votre accès agent ou reconnectez-vous.' : 'Check staff approval or sign in again.')
          return
        }
        if (!response.ok) throw new Error('Queue unavailable')
        const data = await response.json()
        if (!Array.isArray(data.calls)) throw new Error('Invalid queue')
        setNow(Date.now())
        setCalls(data.calls)
        setError('')
      } catch {
        if (controller.signal.aborted) return
        setError(french ? 'File indisponible. Nouvelle tentative…' : 'Queue unavailable. Retrying…')
      }
      if (!controller.signal.aborted) timer = window.setTimeout(refresh, 5000)
    }
    void refresh()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [token])

  useEffect(() => {
    if (!calls?.length || error) return
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [calls?.length, error])

  if (error) return <p role="status">{error}</p>
  if (!calls) return <p role="status">{french ? 'Chargement…' : 'Checking for calls…'}</p>
  if (!calls.length) return <p role="status">{french ? 'Aucun appel en attente' : 'No calls waiting'}</p>
  return <>
    <p className="desk-sr" role="status">{calls.length} {french ? 'en attente' : calls.length === 1 ? 'call waiting' : 'calls waiting'}</p>
    <ol className="waiting-calls">
      {calls.map(({ room, joinedAt }) => {
        const seconds = Math.max(0, Math.floor((now - joinedAt) / 1000))
        const action = french ? 'Répondre' : 'Answer'
        return <li key={room}>
          <div><strong>{callTitle(room)}</strong>
            <p className="desk-sr">{french ? 'En attente' : 'Waiting'} · {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
          </div>
          <button disabled={disabled} onClick={() => answer(room)} aria-label={action + ' ' + callTitle(room)}>{action}</button>
        </li>
      })}
    </ol>
  </>
}
