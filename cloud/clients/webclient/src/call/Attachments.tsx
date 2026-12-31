import Icon from '../../../shared/src/Icon.tsx'
import { acceptedFiles, download, type useCallFiles } from '../../../shared/src/call/use-call-files.ts'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { t } from '../../../shared/src/labels.ts'

const documentIcon = <Icon name="Add document" />
const photoIcon = <Icon name="Take photo" />

export default function Attachments({ live, combined, transfer }: { transfer: ReturnType<typeof useCallFiles>; live: boolean; combined?: boolean }) {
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
    transfer.setMessage('')
    if (combined && file) return void transfer.upload(file)
    if (file) setPreview({ file, url: URL.createObjectURL(file) })
  }

  return <>
    <div className="attachments">
      {combined ? <label className="combined-attachment">
        <span className="attachment-icons">{documentIcon}{photoIcon}</span>
        <span>{t.addFileOrPhoto}</span>
        <input type="file" disabled={transfer.sending} accept={acceptedFiles} onChange={select} />
      </label> : <>
        <label>
          {documentIcon}
          {t.addDocument}
          <input type="file" accept="image/*,application/pdf" onChange={select} />
        </label>
        <label>
          {photoIcon}
          {live ? t.takePhoto : t.addPhoto}
          <input type="file" accept="image/*" capture="environment" onChange={select} />
        </label>
      </>}
    </div>
    {transfer.files.length > 0 && <details className="received-files">
      <summary>↓ {transfer.files.length}</summary>
      {transfer.files.map((file, i) => <button key={i} onClick={() => download(file)}>↓ {file.name}</button>)}
    </details>}
    {!combined && <dialog ref={dialog} onClose={() => setPreview(undefined)} aria-label={t.localPreview}>
      <strong>{t.localPreview}</strong>
      {preview && (preview.file.type.startsWith('image/')
        ? <img src={preview.url} alt={preview.file.name} />
        : <button onClick={() => download(preview.file)}>↓ {preview.file.name}</button>)}
      <button disabled={transfer.sending} type="button" className="small-button"  onClick={() => dialog.current?.close()}>{t.close}</button>
    </dialog>}
  </>
}
