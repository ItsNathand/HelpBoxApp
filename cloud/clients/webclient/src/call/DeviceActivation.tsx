import { useEffect, useRef, useState } from 'react'
import { useLocalParticipant } from '@livekit/components-react'
import { t } from '../labels.ts'

export type Device = 'camera' | 'microphone'

export default function DeviceActivation({ device, onClose }: { device: Device; onClose: () => void }) {
  const { localParticipant } = useLocalParticipant()
  const dialog = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const camera = device === 'camera'
  const title = camera ? t.camOn : t.micOn

  useEffect(() => { dialog.current?.showModal() }, [])

  async function activate() {
    setPending(true)
    setFailed(false)
    try {
      if (camera) await localParticipant.setCameraEnabled(true)
      else await localParticipant.setMicrophoneEnabled(true)
      dialog.current?.close()
    } catch {
      setFailed(true)
      setPending(false)
    }
  }

  return <dialog ref={dialog} className="device-activation" aria-labelledby="device-title"
    aria-describedby="device-info" onClose={onClose} onCancel={event => { if (pending) event.preventDefault() }}>
    <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {camera ? <path d="M3 6h12v12H3Z M15 10l6-3v10l-6-3Z" /> : <>
        <rect x="9" y="3" width="6" height="12" rx="3" />
        <path d="M6 11v1a6 6 0 0 0 12 0v-1M12 18v3m-3 0h6" />
      </>}
    </svg>
    <h2 id="device-title">{title}</h2>
    <p id="device-info" role="status">{failed ? t.device : camera ? t.cameraAccess : t.micAccess}</p>
    <button className="activate-device" type="button" disabled={pending} onClick={activate}>
      {pending ? t.connecting : title}
    </button>
    <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>{t.close}</button>
  </dialog>
}
