import Icon from '../../webclient/src/Icon.tsx'
import { download, useCallFiles } from '../../webclient/src/call/use-call-files.ts'
import { callTitle } from './call-title.ts'
import Documents from './Documents.tsx'
import { useState } from 'react'
import { TrackToggle, VideoTrack } from '@livekit/components-react'
import { Track } from 'livekit-client'
import { useCall } from '../../webclient/src/call/use-call.ts'
import type { CallScreenProps } from '../../webclient/src/call/CallRoom.tsx'
import VideoStage from '../../webclient/src/call/VideoStage.tsx'
import InvitePanel from '../../webclient/src/call/InvitePanel.tsx'
import { t } from '../../webclient/src/labels.ts'

export default function DemoCall({ room, role, leave, participantToken }: CallScreenProps) {
  const call = useCall(room, role)
  const french = navigator.language.startsWith('fr')
  const toggle = { disabled: !call.ready, onDeviceError: call.onDeviceError }

  const transfer = useCallFiles('client', true, participantToken, call.ready)
  const [notes, setNotes] = useState('')

  return <section className="desk-call">
    <div className="desk-call-heading">
      <h1>{callTitle(room).replace(' ', ' #')}</h1>
      <span className="desk-state" role="status" data-connected={call.ready && call.hasPeers}>
        {call.ready ? call.hasPeers ? t.online : french ? 'En attente' : 'Waiting' : call.status}
      </span>
    </div>
    <div id="video" className="desk-stage">
      <VideoStage call={call} showLocal={false} allowFullscreen={Boolean(call.remoteVideo.length || call.remoteScreen)}>
        <div className="desk-passenger">
          <svg viewBox="0 0 24 24"><circle cx="10" cy="7" r="4"/><path d="M2 21v-2q0-5 8-5t8 5v2M17 3q7 4 0 8m2 4q4 1 4 6"/></svg>
          <strong>{french ? 'Voyageur' : 'Passenger'}</strong>
          <span role="status">{call.hasPeers ? (french ? 'Caméra désactivée' : 'Camera is off') : call.status}</span>
        </div>
      </VideoStage>
      <div className="desk-self">
        {call.localVideo ? <VideoTrack trackRef={call.localVideo} playsInline muted /> :
          <Icon name="Camera" />}
      </div>
      <div className="desk-devices">
        <TrackToggle {...toggle} source={Track.Source.Microphone} aria-label={call.isMicrophoneEnabled ? t.micOff : t.micOn} showIcon={false}><Icon name={call.isMicrophoneEnabled ? "Microphone" : "Microphone off"} /></TrackToggle>
        <TrackToggle {...toggle} source={Track.Source.Camera} aria-label={call.isCameraEnabled ? t.camOff : t.camOn} showIcon={false}><Icon name={call.isCameraEnabled ? "Camera" : "Camera off"} /></TrackToggle>
      </div>
    </div>
    <aside>
      <Documents transfer={transfer} />
      <label htmlFor="desk-notes">{french ? 'Notes d’appel' : 'Call notes'}</label>
      <textarea id="desk-notes" value={notes} onChange={event => setNotes(event.target.value)} />
      {notes.trim() && <button className="desk-file" onClick={() => download(new File([notes], callTitle(room) + '.txt', { type: 'text/plain' }))}>
        {french ? 'Télécharger les notes' : 'Download notes'}
      </button>}
    </aside>
    <footer>
      <button className="desk-end" onClick={leave}><Icon name="Leave call" />{call.hasPeers ? (french ? 'Raccrocher' : 'End call') : (french ? 'Annuler' : 'Cancel')}</button>
    </footer>
    {!call.hasPeers && <InvitePanel call={call} />}
    <p role="status">{call.notice}</p>
  </section>
}
