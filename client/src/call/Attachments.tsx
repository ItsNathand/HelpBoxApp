import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { t } from '../labels.ts'

export default function Attachments() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [preview, setPreview] = useState<{ file: File; url: string }>()
  useEffect(() => {
    if (!preview) return
    dialog.current?.showModal()
    return () => URL.revokeObjectURL(preview.url)
  }, [preview])

  function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) setPreview({ file, url: URL.createObjectURL(file) })
  }

  return <>
    <div className="attachments">
      <label>{t.addDocument}<input type="file" accept="image/*,application/pdf" onChange={select} /></label>
      <label>{t.takePhoto}<input type="file" accept="image/*" capture="environment" onChange={select} /></label>
    </div>
    <dialog ref={dialog} onClose={() => setPreview(undefined)} aria-label={t.localPreview}>
      <strong>{t.localPreview}</strong>
      {preview && (preview.file.type.startsWith('image/')
        ? <img src={preview.url} alt={preview.file.name} />
        : <a href={preview.url} target="_blank" rel="noopener noreferrer">{preview.file.name} ↗</a>)}
      <button type="button" className="small-button" onClick={() => dialog.current?.close()}>{t.close}</button>
    </dialog>
  </>
}
