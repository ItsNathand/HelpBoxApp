import Icon from '../Icon.tsx'
import { acceptedFiles, download, sendLabel, useCallFiles } from './use-call-files.ts'
import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { t } from '../labels.ts'

const documentIcon = <Icon name="Add document" />
const photoIcon = <Icon name="Take photo" />

export default function Attachments({ live, combined }: { live: boolean; combined?: boolean }) {
  const transfer = useCallFiles('agent', Boolean(combined))
  const [sent, setSent] = useState(false)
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
    setSent(false)
    if (file) setPreview({ file, url: URL.createObjectURL(file) })
  }

  return <>
    <div className="attachments">
      {combined ? <label className="combined-attachment">
        <span className="attachment-icons">{documentIcon}{photoIcon}</span>
        {t.addFileOrPhoto}
        <input type="file" accept={acceptedFiles} onChange={select} />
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
    <dialog ref={dialog} onClose={() => setPreview(undefined)} aria-label={t.localPreview}>
      <strong>{t.localPreview}</strong>
      {preview && (preview.file.type.startsWith('image/')
        ? <img src={preview.url} alt={preview.file.name} />
        : <button onClick={() => download(preview.file)}>↓ {preview.file.name}</button>)}
      {combined && preview && <>
        {!sent && <button className="small-button send-file" disabled={!live || !transfer.ready || transfer.sending}
          onClick={async () => setSent(await transfer.send(preview.file))}>{sendLabel}</button>}
        <span role="status">{live ? transfer.message : t.waitingAgent}</span>
      </>}
      <button disabled={transfer.sending} type="button" className="small-button"  onClick={() => dialog.current?.close()}>{t.close}</button>
    </dialog>
  </>
}
