import Icon from '../../shared/src/Icon.tsx'
import { download, useCallFiles } from '../../shared/src/call/use-call-files.ts'
import { callTitle } from './call-title.ts'
import Documents from './Documents.tsx'
import Recap from './Recap.tsx'
import { useState } from 'react'
import { VideoTrack } from '@livekit/components-react'
import { useCall } from '../../shared/src/call/use-call.ts'
import { config } from '../../shared/src/config.ts'
import CallRoom from '../../shared/src/call/CallRoom.tsx'
import type { CallProps, CallScreenProps } from '../../shared/src/call/CallRoom.tsx'
import VideoStage from '../../shared/src/call/VideoStage.tsx'
import { t } from '../../shared/src/labels.ts'
import { tr } from './staff-text.ts'

function StaffCall({ room, leave, autoStartMedia = false, participantToken }: CallScreenProps) {
  const call = useCall(room, 'agent', autoStartMedia)
  const mediaLabel = call.mediaActive ? t.disableCameraAndMic : t.enableCameraAndMic

  const transfer = useCallFiles('client', participantToken, call.ready)
  const connected = call.ready && call.hasPeers
  const status = connected ? tr('In progress')
    : call.ready ? tr('Waiting for passenger') : call.status
  const [notes, setNotes] = useState('')

  return <section className="desk-call">
    <div className="desk-card">
      <div id="video" className="desk-stage">
        <VideoStage call={call} allowFullscreen={Boolean(call.remoteVideo.length || call.remoteScreen)}>
          <div className="desk-passenger">
            <svg viewBox="0 0 24 24"><circle cx="10" cy="7" r="4"/><path d="M2 21v-2q0-5 8-5t8 5v2M17 3q7 4 0 8m2 4q4 1 4 6"/></svg>
            <strong>{tr('Passenger')}</strong>
            <span role="status">{connected ? tr('Camera is off') : status}</span>
          </div>
        </VideoStage>
      </div>
      <div className="desk-call-heading">
        <h1>{callTitle(room)}</h1>
        <span className={connected ? 'desk-state desk-sr' : 'desk-state'} role="status" data-connected={connected}>{status}</span>
      </div>
      <div className="desk-self">
        {call.localVideo && <VideoTrack trackRef={call.localVideo} playsInline muted />}
      </div>
      <footer>
        <button className="desk-devices" type="button" aria-label={mediaLabel} title={mediaLabel}
          aria-pressed={call.mediaActive} aria-busy={call.requestingMedia}
          disabled={call.requestingMedia || (!call.ready && !call.mediaActive)} onClick={call.toggleCameraAndMic}>
          <span><Icon name={call.mediaActive ? 'Microphone' : 'Microphone off'} /></span>
          <span><Icon name={call.mediaActive ? 'Camera' : 'Camera off'} /></span>
        </button>
        <button className="desk-end" onClick={leave}><Icon name="Leave call" />{tr('End call')}</button>
      </footer>
    </div>
    <aside>
      <Documents transfer={transfer} />
      {config.recap && <Recap room={room} connected={connected} />}
      <label htmlFor="desk-notes">{tr('Call notes')}</label>
      <textarea id="desk-notes" value={notes} onChange={event => setNotes(event.target.value)} />
      {notes.trim() && <button className="desk-file" onClick={() => download(new File([notes], callTitle(room) + '.txt', { type: 'text/plain' }))}>
        {tr('Download notes')}
      </button>}
    </aside>
    <p role="status">{call.notice}</p>
  </section>
}

export default function Call(props: CallProps) {
  return <CallRoom {...props} Screen={StaffCall} />
}
