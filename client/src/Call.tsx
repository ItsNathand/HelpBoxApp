import { TrackToggle } from '@livekit/components-react'
import { Track } from 'livekit-client'
import { config, localizedUrl } from '../../shared/frontend/config.ts'
import { t } from '../../shared/frontend/labels.ts'
import Phone from '../../shared/frontend/Phone.tsx'
import CallRoom from '../../shared/frontend/call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from '../../shared/frontend/call/CallRoom.tsx'
import { useCall } from '../../shared/frontend/call/use-call.ts'
import type { CallController } from '../../shared/frontend/call/use-call.ts'
import MediaControls from '../../shared/frontend/call/MediaControls.tsx'
import VideoStage from '../../shared/frontend/call/VideoStage.tsx'
import WaitTimer from '../../shared/frontend/call/WaitTimer.tsx'

function WaitingContent() {
  if (config.waitingImage) return <img className="waiting-ad" src={config.waitingImage} alt={t.waitingAd} />
  if (config.waitingLink) return <div className="integration-waiting">
    {config.logo && <img src={config.logo.src} alt={config.logo.alt} />}
    <a href={localizedUrl(config.waitingLink)} target="_blank" rel="noopener noreferrer">{t.waitingAd} ↗</a>
  </div>
  return <div className="video-placeholder"><Phone /><h2>{t.waitingAgent}</h2><p>{t.waitingVideoNote}</p></div>
}

function ClientInvite({ call }: { call: CallController }) {
  const actions = <>
    <button type="button" className="small-button" onClick={call.share}>{call.inviteTitle}</button>
    <button type="button" className="small-button" onClick={call.copy}>{t.copyInvite}</button>
  </>
  return <>
    {config.collapsibleInvite
      ? <details className="client-invite"><summary>{call.inviteTitle}</summary>{actions}</details>
      : <div className="client-invite">{actions}</div>}
    {call.notice === t.copyError && <input aria-label={t.inviteLink} readOnly value={call.invite.href} onFocus={event => event.target.select()} />}
  </>
}

function ClientCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  const { ready, waiting, status, isCameraEnabled } = call
  const documentLayout = config.callLayout === 'document'
  return <div className={`call-screen client-call-screen ${waiting ? 'call-waiting' : 'call-connected'}`}>
    <div className="call-heading">
      <h1>{t.videoCall}</h1>
      {documentLayout && <span className={ready && !waiting ? 'call-badge connected' : 'call-badge'}>
        {ready && !waiting ? t.connected : t.connecting}
      </span>}
    </div>
    <VideoStage call={call}>
      {waiting ? <WaitingContent /> : <div className="video-placeholder">
        {ready && config.avatarText && <span className="agent-avatar" aria-hidden="true">{config.avatarText}</span>}
        {ready && <p>{t.agentCameraOff}</p>}
      </div>}
    </VideoStage>
    <div className="client-call-status">
      {waiting && <span className="waiting-camera-tile">
        <svg className="waiting-camera is-waiting" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 6h3a3 3 0 0 1 3 3v2l5-3v8l-1.5-.9M16 16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a3 3 0 0 1 1-2.3M3 3l18 18" />
        </svg>
      </span>}
      <div role="status"><strong>{status}</strong>{waiting && <p>{t.waitingVideoNote}</p>}</div>
      {waiting && <WaitTimer />}
    </div>
    <section className="client-call-actions">
      {waiting && config.documentReminder && !documentLayout
        ? <p className="document-ready-note">{t.documentReady}</p>
        : <TrackToggle className="document-camera" source={Track.Source.Camera} showIcon={false} disabled={!ready} onDeviceError={call.onDeviceError}>
            <span className="document-copy"><strong>{isCameraEnabled ? t.camOff : t.showDocument}</strong>
              {documentLayout && <small>{t.documentReady}</small>}
            </span>
          </TrackToggle>}
    </section>
    {waiting && <ClientInvite call={call} />}
    <MediaControls call={call} leave={leave} camera={ready} standaloneLeave={documentLayout} />
    <p className="feedback" role="status">{call.notice}</p>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={ClientCall} />
}
