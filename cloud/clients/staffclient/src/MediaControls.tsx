import { StartAudio, TrackToggle } from '@livekit/components-react'
import { Track } from 'livekit-client'
import { t } from '../../shared/src/labels.ts'
import type { CallController } from '../../shared/src/call/use-call.ts'

export default function MediaControls({ call, leave, camera = true, standaloneLeave = false, screenShare = false, canSwitchCamera = false }: {
  call: CallController
  leave: () => void
  camera?: boolean
  standaloneLeave?: boolean
  screenShare?: boolean
  canSwitchCamera?: boolean
}) {
  const micLabel = call.isMicrophoneEnabled ? t.micActive : t.micInactive
  const cameraLabel = call.isCameraEnabled ? t.camActive : t.camInactive
  return <>
    <div className={`controls ${screenShare ? 'controls-screen-share' : ''} ${canSwitchCamera ? 'controls-camera-switch' : ''}`}>
      <TrackToggle source={Track.Source.Microphone} showIcon disabled={!call.ready} onDeviceError={call.onDeviceError}>
        {standaloneLeave ? micLabel : call.isMicrophoneEnabled ? t.micOff : t.micOn}
      </TrackToggle>
      {camera && <TrackToggle source={Track.Source.Camera} showIcon disabled={!call.ready} onDeviceError={call.onDeviceError}>
        {standaloneLeave ? cameraLabel : call.isCameraEnabled ? t.camOff : t.camOn}
      </TrackToggle>}
      {canSwitchCamera && <button type="button" className="switch-camera" aria-label={t.switchCamera}
        title={t.switchCamera} disabled={!call.ready || !call.isCameraEnabled} onClick={call.switchCamera}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 7l2 5M4 12l2 5a7 7 0 0 0 12.4-2" />
        </svg>
        {t.switchCamera}
      </button>}
      {screenShare && <TrackToggle source={Track.Source.ScreenShare} showIcon disabled={!call.ready} onDeviceError={call.onDeviceError}>
        {call.isScreenShareEnabled ? t.stopScreenShare : t.shareScreen}
      </TrackToggle>}
      <StartAudio className="start-audio" label={t.audio} />
      {!standaloneLeave && <button className="leave-call" onClick={leave}>{t.leave}</button>}
    </div>
  </>
}
