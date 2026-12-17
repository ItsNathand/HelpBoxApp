import { useEffect, useState } from 'react'
import { useRemoteParticipants, useRoomContext } from '@livekit/components-react'
import { locale } from '../labels.ts'

const topic = 'helpbox-files'
const types = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
const limit = 10 * 1024 * 1024
export const acceptedFiles = types.join(',')
const fr = locale === 'fr'
const error = fr ? 'Échec du transfert' : 'Transfer failed'
export const sendLabel = fr ? 'Envoyer' : 'Send file'

export function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function useCallFiles(role: 'agent' | 'client', enabled = true) {
  const room = useRoomContext()
  const peer = useRemoteParticipants().find(p => p.attributes.role === role)
  const [files, setFiles] = useState<File[]>([])
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    room.registerByteStreamHandler(topic, async (reader, sender) => {
      const { name, mimeType, size } = reader.info
      if (room.remoteParticipants.get(sender.identity)?.attributes.role !== role ||
          !types.includes(mimeType) || !size || size > limit) return
      try {
        const parts: ArrayBuffer[] = []
        let bytes = 0
        for await (const chunk of reader.withAbortSignal(controller.signal)) {
          bytes += chunk.length
          if (bytes > size) throw new Error('Invalid size')
          parts.push(new Uint8Array(chunk).buffer)
        }
        if (bytes !== size) throw new Error('Incomplete file')
        const extension = mimeType.split('/')[1]
        const safeName = (name || 'file').replace(/[^a-zA-Z0-9 _.-]/g, '_').slice(0, 120)
        const filename = safeName.toLowerCase().endsWith('.' + extension) ? safeName : safeName + '.' + extension
        const file = new File(parts, filename, { type: 'application/octet-stream' })
        setFiles(current => [...current.slice(-4), file])
      } catch {
        if (!controller.signal.aborted) setMessage(error)
      }
    })
    return () => {
      controller.abort()
      room.unregisterByteStreamHandler(topic)
    }
  }, [room, role, enabled])

  async function send(file: File) {
    if (!peer || sending) return false
    if (!types.includes(file.type) || !file.size || file.size > limit) {
      setMessage('PNG, JPEG, WebP, PDF · 10 MB max')
      return false
    }
    setSending(true)
    setMessage('…')
    try {
      await room.localParticipant.sendFile(file, { topic, destinationIdentities: [peer.identity] })
      setMessage(fr ? 'Fichier envoyé' : 'File sent')
      return true
    } catch {
      setMessage(error)
      return false
    } finally {
      setSending(false)
    }
  }
  return { files, message, setMessage, sending, send, ready: Boolean(peer) }
}
