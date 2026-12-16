import { StartAudio, TrackToggle } from '@livekit/components-react'
import { Track } from 'livekit-client'
import { t } from '../labels.ts'
import type { CallController } from './use-call.ts'

export default function MediaControls({ call, leave, camera = true, standaloneLeave = false }: {
  call: CallController
  leave: () => void
  camera?: boolean
  standaloneLeave?: boolean
}) {
  return <>
    <div className="controls">
      <TrackToggle source={Track.Source.Microphone} showIcon disabled={!call.ready} onDeviceError={call.onDeviceError}>
        {call.isMicrophoneEnabled ? t.micOff : t.micOn}
      </TrackToggle>
      {camera && <TrackToggle source={Track.Source.Camera} showIcon disabled={!call.ready} onDeviceError={call.onDeviceError}>
        {call.isCameraEnabled ? t.camOff : t.camOn}
      </TrackToggle>}
      <StartAudio className="start-audio" label={t.audio} />
      {!standaloneLeave && <button className="leave-call" onClick={leave}>{t.leave}</button>}
    </div>
    {standaloneLeave && <button className="standalone-leave" onClick={leave}>{t.leave}</button>}
  </>
}
