import Icon from '../../../shared/src/Icon.tsx'
import { acceptedFiles, download, type useCallFiles } from '../../../shared/src/call/use-call-files.ts'
import type { ChangeEvent } from 'react'
import { t } from '../../../shared/src/labels.ts'

export default function Attachments({ transfer }: { transfer: ReturnType<typeof useCallFiles> }) {
  function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    transfer.setMessage('')
    if (file) void transfer.upload(file)
  }

  return <>
    <div className="attachments">
      <label className="combined-attachment">
        <span className="attachment-icons"><Icon name="Add document" /><Icon name="Take photo" /></span>
        <span>{t.addFileOrPhoto}</span>
        <input type="file" disabled={transfer.sending} accept={acceptedFiles} onChange={select} />
      </label>
    </div>
    {transfer.files.length > 0 && <details className="received-files">
      <summary>↓ {transfer.files.length}</summary>
      {transfer.files.map((file, i) => <button key={i} onClick={() => download(file)}>↓ {file.name}</button>)}
    </details>}
  </>
}
