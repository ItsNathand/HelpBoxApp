import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Icon from './Icon.tsx'
import WaitingAds from './call/WaitingAds.tsx'
import { readScreen } from './accessibility.ts'
import { refined } from './refined-copy.ts'
import type { SessionController } from './use-session.ts'

const preparationMs = 5_000

// Sample recap for the demo. Nothing here comes from the call.
export default function Recap({ controller: { submit, busy, completionMs } }: { controller: SessionController }) {
  // A refresh shortens the time left, so skip the wait that already happened.
  const [ready, setReady] = useState(completionMs <= 30_000 - preparationMs)
  const ended = useRef<HTMLElement>(null)
  const card = useRef<HTMLElement>(null)
  const folded = useRef<{ height: string; drop: string }>(null)
  // The same card rises and unfolds, so CSS needs its place and height before and after.
  useLayoutEffect(() => {
    if (!ready || !folded.current || !card.current) return
    card.current.style.setProperty('--folded', folded.current.height)
    card.current.style.setProperty('--drop', folded.current.drop)
    card.current.style.setProperty('--unfolded', getComputedStyle(card.current).height)
    card.current.parentElement!.classList.add('recap-unfolding')
  }, [ready])
  useEffect(() => {
    if (ready) return
    const timer = window.setTimeout(() => {
      if (card.current && ended.current) folded.current = { height: getComputedStyle(card.current).height, drop: getComputedStyle(ended.current).height }
      setReady(true)
      window.setTimeout(readScreen)
    }, preparationMs - (30_000 - completionMs))
    return () => window.clearTimeout(timer)
  }, [ready, completionMs])
  return <form className="recap" onSubmit={submit}>
    <header ref={ended} className="recap-ended" role="status" aria-hidden={ready}>
      <Icon name="Call complete" className="complete-icon" />
      <h1>{refined.callEnded}</h1>
    </header>
    {ready ? <section ref={card} className="recap-card recap-ready" role="status">
      <h1>{refined.recap}</h1>
      <h2>{refined.subject}</h2>
      <ol>{refined.steps.map(([before, strong, after]) => <li key={strong}><span>{before}<b>{strong}</b>{after}</span></li>)}</ol>
      {/* Chat has no screen yet. */}
      <button type="button" className="recap-chat" disabled>{refined.chat}
        <svg viewBox="0 0 512 512" aria-hidden="true">
          <path fill="#2775e2" d="M128 43h256a85 85 0 0 1 85 85v171a85 85 0 0 1-85 85H243l-79 79c-13 13-36 4-36-15v-64a85 85 0 0 1-85-85V128a85 85 0 0 1 85-85Z" />
          <path fill="#ecebea" d="M192 213a32 32 0 1 1-64 0 32 32 0 0 1 64 0Zm96 0a32 32 0 1 1-64 0 32 32 0 0 1 64 0Zm96 0a32 32 0 1 1-64 0 32 32 0 0 1 64 0Z" />
        </svg>
      </button>
    </section> : <section ref={card} className="recap-card recap-pending" role="status">
      <h2>{refined.preparing}</h2>
      <div aria-hidden="true"><i /><i /><i /></div>
    </section>}
    {ready && <button className="call-action home-call-action recap-call" disabled={busy}>
      <span className="home-handset" aria-hidden="true" />
      <span className="call-action-title">{refined.callBack}</span>
    </button>}
    <WaitingAds delay={0} />
  </form>
}
