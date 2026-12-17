import { acceptedFiles, download, sendLabel, useCallFiles } from '../../webclient/src/call/use-call-files.ts'
import { callTitle } from './call-title.ts'
import { useRef, useState } from 'react'
import { StartAudio, TrackToggle, VideoTrack } from '@livekit/components-react'
import { Track } from 'livekit-client'
import { useCall } from '../../webclient/src/call/use-call.ts'
import type { CallScreenProps } from '../../webclient/src/call/CallRoom.tsx'
import VideoStage from '../../webclient/src/call/VideoStage.tsx'
import InvitePanel from '../../webclient/src/call/InvitePanel.tsx'
import { t } from '../../webclient/src/labels.ts'

export default function DemoCall({ room, role, leave }: CallScreenProps) {
  const call = useCall(room, role)
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File>()
  const french = navigator.language.startsWith('fr')
  const toggle = { disabled: !call.ready, onDeviceError: call.onDeviceError }

  const transfer = useCallFiles('client')
  const [notes, setNotes] = useState('')

  return <section className="desk-call">
    <div className="desk-call-heading">
      <h1>{callTitle(room)}</h1>
      <span className="desk-state" role="status" data-connected={call.ready && call.hasPeers}>
        {call.ready ? call.hasPeers ? t.online : french ? 'En attente' : 'Waiting' : call.status}
      </span>
    </div>
    <div className="desk-stage">
      <VideoStage call={call} showLocal={false} allowFullscreen={Boolean(call.remoteVideo.length || call.remoteScreen)}>
        <div className="desk-passenger">
          <svg viewBox="0 0 24 24"><circle cx="10" cy="7" r="4"/><path d="M2 21v-2q0-5 8-5t8 5v2M17 3q7 4 0 8m2 4q4 1 4 6"/></svg>
          <strong>{french ? 'Voyageur' : 'Passenger'}</strong>
          <span role="status">{call.hasPeers ? (french ? 'Caméra désactivée' : 'Camera is off') : call.status}</span>
        </div>
      </VideoStage>
      <div className="desk-self">
        {call.localVideo ? <VideoTrack trackRef={call.localVideo} playsInline muted /> :
          <svg viewBox="0 0 24 24"><path d="M3 6h12v12H3Z M15 10l6-3v10l-6-3Z"/></svg>}
        <strong>{french ? 'Vous' : 'You'}</strong>
      </div>
      <div className="desk-devices">
        <TrackToggle {...toggle} source={Track.Source.Microphone} aria-label={call.isMicrophoneEnabled ? t.micOff : t.micOn} />
        <TrackToggle {...toggle} source={Track.Source.Camera} aria-label={call.isCameraEnabled ? t.camOff : t.camOn} />
      </div>
    </div>
    <aside>
      <label htmlFor="desk-notes">{french ? 'Notes d’appel' : 'Call notes'}</label>
      <textarea id="desk-notes" value={notes} onChange={event => setNotes(event.target.value)} />
      {notes.trim() && <button className="desk-file" onClick={() => download(new File([notes], callTitle(room) + '.txt', { type: 'text/plain' }))}>
        {french ? 'Télécharger les notes' : 'Download notes'}
      </button>}
      {file && <button className="desk-file send-file" disabled={!transfer.ready || transfer.sending}
        onClick={async () => { if (await transfer.send(file)) setFile(undefined) }}>
        {sendLabel} · {file.name}
      </button>}
      {transfer.message && <span role="status">{transfer.message}</span>}
      {transfer.files.map((received, i) => <button key={i} className="desk-file received-file" onClick={() => download(received)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h9l5 5v15H5ZM14 2v6h5M12 11v7m-3-3 3 3 3-3"/></svg>
        <span>{received.name}</span><small>{Math.ceil(received.size / 1024)} {french ? 'Ko' : 'KB'}</small>
      </button>)}
    </aside>
    <footer>
      {typeof navigator.mediaDevices?.getDisplayMedia === 'function' &&
        <TrackToggle {...toggle} source={Track.Source.ScreenShare}>
          {call.isScreenShareEnabled ? t.stopScreenShare : t.shareScreen}
        </TrackToggle>}
      <input hidden ref={fileInput} type="file" accept={acceptedFiles}
        onChange={event => {
          const selected = event.target.files?.[0]
          event.target.value = ''
          transfer.setMessage('')
          setFile(selected)
        }} />
      <button disabled={transfer.sending} onClick={() => fileInput.current?.click()}><svg viewBox="0 0 24 24"><path d="M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6m-6 4h4"/></svg>{french ? 'Ouvrir un fichier' : 'Open file'}</button>
      <button className="desk-end" onClick={leave}><svg viewBox="0 0 24 24"><path d="M2 14l1-3q9-6 18 0l1 3-5 2-2-3q-3-1-6 0l-2 3Z"/></svg>{call.hasPeers ? (french ? 'Raccrocher' : 'End call') : (french ? 'Annuler' : 'Cancel')}</button>
    </footer>
    <StartAudio label={t.audio} />
    {!call.hasPeers && <InvitePanel call={call} />}
    <p role="status">{call.notice}</p>
  </section>
}
