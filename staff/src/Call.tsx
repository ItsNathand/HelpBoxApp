import CallRoom from '../../shared/frontend/call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from '../../shared/frontend/call/CallRoom.tsx'
import { useCall } from '../../shared/frontend/call/use-call.ts'
import VideoStage from '../../shared/frontend/call/VideoStage.tsx'
import MediaControls from '../../shared/frontend/call/MediaControls.tsx'
import InvitePanel from '../../shared/frontend/call/InvitePanel.tsx'
import Phone from '../../shared/frontend/Phone.tsx'
import { t } from '../../shared/frontend/labels.ts'

function StaffCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  return <div className="call-screen">
    <div className="call-heading">
      <p className="eyebrow">{t.agentWorkspace}</p>
      <h1>{t.clientCall}</h1>
      <p className="connection-state" role="status"><span className={call.ready ? 'status-dot ready' : 'status-dot'} />{call.status}</p>
    </div>
    <VideoStage call={call}>
      <div className="video-placeholder"><Phone />
        <h2>{call.hasPeers ? t.cameraHidden : t.waitingClient}</h2>
        <p>{call.hasPeers ? t.cameraHiddenNote : t.waitingClientNote}</p>
      </div>
    </VideoStage>
    <InvitePanel call={call} />
    <MediaControls call={call} leave={leave} />
    <p className="feedback" role="status">{call.notice}</p>
  </div>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={StaffCall} />
}
