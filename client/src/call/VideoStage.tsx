import type { ReactNode } from 'react'
import { VideoTrack } from '@livekit/components-react'
import type { CallController } from './use-call.ts'

export default function VideoStage({ call, children }: { call: CallController; children: ReactNode }) {
  return <div className="video-stage">
    {call.remoteVideo.length
      ? call.remoteVideo.map(track => <VideoTrack className="remote-video" key={track.publication.trackSid} trackRef={track} playsInline />)
      : children}
    {call.localVideo && <VideoTrack className="self-video" trackRef={call.localVideo} playsInline muted />}
  </div>
}
