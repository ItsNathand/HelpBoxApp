import Icon from '../../webclient/src/Icon.tsx'
import { download, useCallFiles } from '../../webclient/src/call/use-call-files.ts'
import { callTitle } from './call-title.ts'
import Documents from './Documents.tsx'
import { useState } from 'react'
import { VideoTrack } from '@livekit/components-react'
import { useCall } from '../../webclient/src/call/use-call.ts'
import type { CallScreenProps } from '../../webclient/src/call/CallRoom.tsx'
import VideoStage from '../../webclient/src/call/VideoStage.tsx'
import { t } from '../../webclient/src/labels.ts'

export default function DemoCall({ room, role, leave, autoStartMedia, participantToken }: CallScreenProps) {
  const call = useCall(room, role, autoStartMedia)
  const french = navigator.language.startsWith('fr')
  const mediaLabel = call.mediaActive ? t.disableCameraAndMic : t.enableCameraAndMic

  const transfer = useCallFiles('client', true, participantToken, call.ready)
  const connected = call.ready && call.hasPeers
  const status = connected ? (french ? 'En cours' : 'In progress')
    : call.ready ? (french ? 'En attente du voyageur' : 'Waiting for passenger') : call.status
  const [notes, setNotes] = useState('')

  return <section className="desk-call">
    <div className="desk-card">
      <div id="video" className="desk-stage">
        <VideoStage call={call} showLocal={false} allowFullscreen={Boolean(call.remoteVideo.length || call.remoteScreen)}>
          <div className="desk-passenger">
            <svg viewBox="0 0 24 24"><circle cx="10" cy="7" r="4"/><path d="M2 21v-2q0-5 8-5t8 5v2M17 3q7 4 0 8m2 4q4 1 4 6"/></svg>
            <strong>{french ? 'Voyageur' : 'Passenger'}</strong>
            <span role="status">{connected ? (french ? 'Caméra désactivée' : 'Camera is off') : status}</span>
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
        <button className="desk-end" onClick={leave}><Icon name="Leave call" />{french ? 'Raccrocher' : 'End call'}</button>
      </footer>
    </div>
    <aside>
      <Documents transfer={transfer} />
      <label htmlFor="desk-notes">{french ? 'Notes d’appel' : 'Call notes'}</label>
      <textarea id="desk-notes" value={notes} onChange={event => setNotes(event.target.value)} />
      {notes.trim() && <button className="desk-file" onClick={() => download(new File([notes], callTitle(room) + '.txt', { type: 'text/plain' }))}>
        {french ? 'Télécharger les notes' : 'Download notes'}
      </button>}
    </aside>
    <p role="status">{call.notice}</p>
  </section>
}
