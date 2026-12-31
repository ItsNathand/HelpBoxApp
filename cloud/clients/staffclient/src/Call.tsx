import { config } from '../../shared/src/config.ts'
import DemoCall from './DemoCall.tsx'
import CallRoom from '../../shared/src/call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from '../../shared/src/call/CallRoom.tsx'
import { useCall } from '../../shared/src/call/use-call.ts'
import VideoStage from '../../shared/src/call/VideoStage.tsx'
import MediaControls from './MediaControls.tsx'
import InvitePanel from './InvitePanel.tsx'
import Phone from '../../shared/src/Phone.tsx'
import { t } from '../../shared/src/labels.ts'

function StaffCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  return <div className="call-screen">
    <div className="call-heading">
      <p className="eyebrow">{t.agentWorkspace}</p>
      <h1>{t.clientCall}</h1>
      <p className="connection-state" role="status"><span className={call.ready ? 'status-dot ready' : 'status-dot'} />{call.status}</p>
    </div>
    <VideoStage call={call} participantLabel={call.hasPeers ? t.clientName : undefined} allowFullscreen={call.hasPeers}>
      <div className="video-placeholder"><Phone />
        <h2>{call.hasPeers ? t.cameraHidden : t.waitingClient}</h2>
        <p>{call.hasPeers ? t.cameraHiddenNote : t.waitingClientNote}</p>
      </div>
    </VideoStage>
    <InvitePanel call={call} />
    <MediaControls call={call} leave={leave}
      screenShare={typeof navigator.mediaDevices?.getDisplayMedia === 'function'} />
    <p className="feedback" role="status">{call.notice}</p>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={config.demoStaff ? DemoCall : StaffCall} />
}
