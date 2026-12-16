import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { VideoTrack } from '@livekit/components-react'
import { t } from '../labels.ts'
import type { CallController } from './use-call.ts'

export default function VideoStage({ call, children, participantLabel, showLocal = true, allowFullscreen = false }: {
  call: CallController
  children: ReactNode
  participantLabel?: string
  showLocal?: boolean
  allowFullscreen?: boolean
}) {
  const stage = useRef<HTMLDivElement>(null)
  const [canFullscreen, setCanFullscreen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  useEffect(() => {
    setCanFullscreen(typeof document.documentElement.requestFullscreen === 'function')
    const update = () => setFullscreen(document.fullscreenElement === stage.current)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  async function toggleFullscreen() {
    if (!stage.current) return
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await stage.current.requestFullscreen()
    } catch { /* Fullscreen is optional on browsers that do not allow it. */ }
  }
  return <div className="video-stage" ref={stage}>
    {call.remoteScreen
      ? <VideoTrack className="remote-screen" trackRef={call.remoteScreen} playsInline />
      : call.remoteVideo.length
        ? call.remoteVideo.map(track => <VideoTrack className="remote-video" key={track.publication.trackSid} trackRef={track} playsInline />)
        : children}
    {call.remoteScreen && call.remoteVideo.map(track => <VideoTrack className="remote-camera-preview" key={track.publication.trackSid} trackRef={track} playsInline />)}
    {showLocal && call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
    {call.hasPeers && participantLabel && <span className="video-participant">{participantLabel}</span>}
    {call.remoteScreen && <span className="screen-share-label">{t.screenSharing}</span>}
    {allowFullscreen && canFullscreen && <button className="video-fullscreen" type="button"
      aria-label={fullscreen ? t.exitFullscreen : t.fullscreen} title={fullscreen ? t.exitFullscreen : t.fullscreen}
      onClick={toggleFullscreen}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {fullscreen ? <path d="M8 3v5H3m13-5v5h5M8 21v-5H3m13 5v-5h5" /> : <path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" />}
      </svg>
    </button>}
  </div>
}
