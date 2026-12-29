import { useEffect, useRef, useState } from 'react'
import { useRemoteParticipants, useRoomContext } from '@livekit/components-react'
import { config } from '../config.ts'
import { locale } from '../labels.ts'

const topic = 'helpbox-files'
const types = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf']
const limit = 10 * 1024 * 1024
export const acceptedFiles = types.join(',')
const fileCopy = {
  en: { sending: 'Uploading…', maximum: '5 files maximum', failed: 'Upload failed. Try again.', transfer: 'Transfer failed', send: 'Send file', sent: 'File sent' },
  fr: { sending: 'Envoi en cours…', maximum: '5 fichiers maximum', failed: 'Échec de l’envoi. Réessayez.', transfer: 'Échec du transfert', send: 'Envoyer le fichier', sent: 'Fichier envoyé' },
  pl: { sending: 'Wysyłanie…', maximum: 'Maksymalnie 5 plików', failed: 'Spróbuj ponownie', transfer: 'Transfer failed', send: 'Send file', sent: 'File sent' },
  es: { sending: 'Enviando…', maximum: 'Máximo 5 archivos', failed: 'Error al enviar. Inténtelo de nuevo.', transfer: 'Error de transferencia', send: 'Enviar archivo', sent: 'Archivo enviado' },
  de: { sending: 'Wird gesendet…', maximum: 'Höchstens 5 Dateien', failed: 'Senden fehlgeschlagen. Bitte erneut versuchen.', transfer: 'Übertragung fehlgeschlagen', send: 'Datei senden', sent: 'Datei gesendet' },
}[locale]
const error = fileCopy.transfer
export const sendLabel = fileCopy.send

export function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export function useCallFiles(role: 'agent' | 'client', enabled = true, token = '', connected = false) {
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

  // The initial join token expires during longer calls.
  const bearer = useRef(token)
  useEffect(() => {
    bearer.current = token
    const refresh = (value: string) => { bearer.current = value }
    const engine = room.engine
    engine.on('tokenRefreshed', refresh)
    return () => { engine.off('tokenRefreshed', refresh) }
  }, [room, token])

  const [stored, setStored] = useState<File[]>([])
  const [storageError, setStorageError] = useState(false)
  useEffect(() => {
    if (!connected || role !== 'client' || !token) return
    const controller = new AbortController()
    const { signal } = controller
    const cache = new Map<string, File>()
    let timer: number
    async function sync() {
      const headers = { Authorization: 'Bearer ' + bearer.current }
      try {
        const response = await fetch('/documents', { headers, signal })
        if (!response.ok) throw Error()
        const names: string[] = await response.json()
        for (const name of names) {
          if (cache.has(name)) continue
          const result = await fetch('/documents?file=' + encodeURIComponent(name), { headers, signal })
          if (!result.ok) throw Error()
          cache.set(name, new File([await result.blob()], name.slice(37), { type: 'application/octet-stream' }))
        }
        for (const name of cache.keys()) if (!names.includes(name)) cache.delete(name)
        if (!signal.aborted) {
          setStored(names.reverse().map(name => cache.get(name)!))
          setStorageError(false)
        }
      } catch {
        if (!signal.aborted) setStorageError(true)
      }
      if (!signal.aborted) timer = window.setTimeout(sync, 5000)
    }
    void sync()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [connected, role, token])

  const [uploads, setUploads] = useState<string[]>([])
  // Preview for each upload, empty when it is not an image.
  const [photos, setPhotos] = useState<string[]>([])
  async function upload(file: File) {
    if (sending) return
    if (!types.includes(file.type) || !file.size || file.size > limit) {
      setMessage('PNG, JPEG, WebP, PDF · 10 MB max')
      return
    }
    setSending(true)
    setMessage(fileCopy.sending)
    try {
      const result = await fetch('/documents', {
        method: 'POST', headers: {
          Authorization: 'Bearer ' + bearer.current, 'X-File-Name': encodeURIComponent(file.name),
        }, body: file,
      })
      if (result.status === 409) {
        setMessage(fileCopy.maximum)
        return
      }
      if (result.status !== 201) throw Error()
      setUploads(current => [file.name, ...current])
      if (config.refined) {
        const photo = file.type.startsWith('image/') ? URL.createObjectURL(file) : ''
        setPhotos(current => [photo, ...current])
      }
      setMessage('')
    } catch {
      setMessage(fileCopy.failed)
    } finally {
      setSending(false)
    }
  }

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
      setMessage(fileCopy.sent)
      return true
    } catch {
      setMessage(error)
      return false
    } finally {
      setSending(false)
    }
  }
  return {
    files: [...stored, ...files], message: message || (storageError ? error : ''),
    setMessage, sending, send, upload, uploads, photos, ready: Boolean(peer),
  }
}
