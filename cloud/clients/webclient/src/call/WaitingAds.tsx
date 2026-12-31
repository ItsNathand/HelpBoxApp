import { useEffect, useState } from 'react'
import { config } from '../../../shared/src/config.ts'
import { locale, t } from '../../../shared/src/labels.ts'
import { scheduleWaitingAdRotation } from './waiting-ads.ts'

export function AdRotation({ ads, delay = config.demoClient ? 3_000 : 5_000 }: { ads: NonNullable<typeof config.waitingAds>; delay?: number }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setRevealed(true), delay)
    return () => window.clearTimeout(timer)
  }, [delay])

  useEffect(() => {
    if (!revealed || paused) return
    return scheduleWaitingAdRotation(() => {
      setActiveIndex(index => (index + 1) % ads.length)
    }, ads.length)
  }, [ads.length, paused, revealed])

  return <figure className="waiting-promo waiting-promo-rotating" data-revealed={revealed && ads.length > 0}>
    <figcaption>{t.advertisement}</figcaption>
    <div className="waiting-ad-frame">
      {ads.map((ad, index) => {
        const active = index === activeIndex
        return <img key={ad.src} className={`waiting-ad waiting-ad-slide${active ? ' is-active' : ''}`}
          src={ad.src} alt={active ? ad.alt[locale] : ''} aria-hidden={!active} />
      })}
      {ads.length > 1 && <button className="waiting-ad-toggle" type="button" onClick={() => setPaused(!paused)}
        aria-label={paused ? t.resumeAds : t.pauseAds}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zm6 0h4v14h-4z" />}
        </svg>
      </button>}
    </div>
  </figure>
}

export function useWaitingAds() {
  const [ads, setAds] = useState(config.demoClient ? undefined : config.waitingAds)
  useEffect(() => {
    if (!config.demoClient) return
    const controller = new AbortController()
    fetch('/waiting-ads', { signal: controller.signal }).then(async r => {
      setAds(r.ok ? await r.json() : [])
    }).catch(() => { if (!controller.signal.aborted) setAds([]) })
    return () => controller.abort()
  }, [])
  return ads
}

export default function WaitingAds({ delay }: { delay?: number }) {
  const ads = useWaitingAds()
  return ads?.length !== 0 && <AdRotation ads={ads ?? []} delay={delay} />
}
