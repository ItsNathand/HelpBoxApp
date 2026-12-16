import { VideoTrack, useRemoteParticipants } from '@livekit/components-react'
import Attachments from './call/Attachments.tsx'
import { config, localizedUrl } from './config.ts'
import { t } from './labels.ts'
import Phone from './Phone.tsx'
import CallRoom from './call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from './call/CallRoom.tsx'
import { useCall } from './call/use-call.ts'
import MediaControls from './call/MediaControls.tsx'
import VideoStage from './call/VideoStage.tsx'
import WaitTimer from './call/WaitTimer.tsx'

function WaitingContent() {
  if (config.waitingImage) return <figure className="waiting-promo">
    <figcaption>{t.advertisement}</figcaption>
    <img className="waiting-ad" src={config.waitingImage} alt={t.advertisement} />
  </figure>
  if (config.waitingLink) return <div className="integration-waiting">
    {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
    <a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a>
  </div>
  return <div className="video-placeholder"><Phone /><h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
}

function ClientCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  const [agent] = useRemoteParticipants()
  const connected = call.ready && call.hasPeers
  const badge = connected ? t.online : call.status === t.reconnecting ? t.reconnecting : t.dialing
  return <div className={`call-screen client-call-screen ${connected ? 'call-connected' : 'call-waiting'}`}>
    {connected ? <span className="call-badge" role="status">{badge}</span> :
      <details className="client-invite">
        <summary className="call-badge" aria-label={call.inviteTitle} title={call.inviteTitle}>{badge}</summary>
        <div className="invite-actions">
          <button type="button" className="small-button" onClick={call.share}>{call.inviteTitle}</button>
          <button type="button" className="small-button" onClick={call.copy}>{t.copyInvite}</button>
          {call.notice === t.copyError && <input aria-label={t.inviteLink} readOnly value={call.invite.href} onFocus={event => event.target.select()} />}
        </div>
      </details>}
    {connected ? <figure className="agent-video">
      <VideoStage call={call} showLocal={false} allowFullscreen>
        <div className="video-placeholder"><p>{t.agentCameraOff}</p></div>
      </VideoStage>
      <figcaption>{agent?.name || t.agentName}</figcaption>
    </figure> : <>
      <WaitingContent />
      <div className="client-call-status">
        <div role="status"><strong>{t.waitingAgent}</strong><p>{t.waitingVideoNote}</p></div>
        <WaitTimer active={call.ready} />
      </div>
    </>}
    <Attachments />
    <div className="camera-panel">
      <MediaControls call={call} leave={leave} standaloneLeave canSwitchCamera />
      <div className="camera-preview">
        {call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
      </div>
    </div>
    <p className="feedback" role="status">{call.notice}</p>
    <button type="button" className="standalone-leave" onClick={leave}>{t.leave}</button>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={ClientCall} />
}
