import StaffDialog from './StaffDialog.tsx'
import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, PDFDocumentLoadingTask, RenderTask } from 'pdfjs-dist'
import { acceptedFiles, download, sendLabel, type useCallFiles } from '../../webclient/src/call/use-call-files.ts'

const fr = navigator.language.startsWith('fr')
const tr = (en: string, french: string) => fr ? french : en
const formats = 'PDF, PNG, JPEG, WebP · 10 ' + tr('MB max', 'Mo max')
type Transfer = ReturnType<typeof useCallFiles>

function Viewer({ file, close }: { file: File, close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const [source, setSource] = useState<PDFDocumentProxy | ImageBitmap>()
  const [page, setPage] = useState(1)
  const [angle, setAngle] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState(false)
  const count = source && 'numPages' in source ? source.numPages : 1
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    let stopped = false
    let task: PDFDocumentLoadingTask | undefined
    let image: ImageBitmap | undefined
    async function read() {
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (stopped) return
      if (new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-') {
        const pdf = await import('pdfjs-dist')
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        if (stopped) return
        pdf.GlobalWorkerOptions.workerSrc = worker.default
        task = pdf.getDocument({ data: bytes, maxImageSize: 24000000, useWasm: false })
        const doc = await task.promise
        if (!stopped) setSource(doc)
      } else {
        const type = bytes[0] === 137 ? 'image/png' : bytes[0] === 255 ? 'image/jpeg' :
          new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP' ? 'image/webp' : ''
        if (!type) throw Error()
        image = await createImageBitmap(new Blob([bytes], { type }))
        if (stopped) image.close()
        else setSource(image)
      }
    }
    void read().catch(() => { if (!stopped) setError(true) })
    return () => { stopped = true; image?.close(); void task?.destroy(); element.close() }
  }, [file])

  useEffect(() => {
    if (!source) return
    const box = surface.current!
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-label', file.name)
    box.replaceChildren(canvas)
    let stopped = false
    let render: RenderTask | undefined
    async function draw() {
      if (!source) return
      const pdfPage = 'getPage' in source ? await source.getPage(page) : null
      if (stopped) return
      const rotation = (angle + (pdfPage?.rotate || 0)) % 360
      const view = pdfPage?.getViewport({ scale: 1, rotation })
      const bitmap = source instanceof ImageBitmap ? source : null
      const width = view?.width ?? (angle % 180 ? bitmap!.height : bitmap!.width)
      const height = view?.height ?? (angle % 180 ? bitmap!.width : bitmap!.height)
      const fit = Math.min((box.clientWidth - 24) / width, (box.clientHeight - 24) / height)
      const scale = Math.min(8192 / Math.max(width,height), Math.sqrt(14000000 / (width*height)), fit * zoom * 2)
      canvas.width = width * scale
      canvas.height = height * scale
      canvas.style.width = width * fit * zoom + 'px'
      if (pdfPage) {
        render = pdfPage.render({ canvas, viewport: pdfPage.getViewport({ scale, rotation }) })
        await render.promise
      } else if (bitmap) {
        const ctx = canvas.getContext('2d')!
        ctx.translate(canvas.width/2, canvas.height/2)
        ctx.rotate(angle * Math.PI/180)
        ctx.scale(scale, scale)
        ctx.drawImage(bitmap, -bitmap.width/2, -bitmap.height/2)
      }
    }
    void draw().catch(() => { if (!stopped) setError(true) })
    return () => { stopped = true; render?.cancel() }
  }, [page, angle, zoom, source, file.name])

  return <dialog className="doc-reader" aria-label={file.name} ref={dialog} onCancel={close}>
    <div><strong>{file.name}</strong><button onClick={() => download(file)}>{tr('Download','Télécharger')}</button>
      <button onClick={close}>{tr('Close','Fermer')} ×</button></div>
    <div className="doc-page" ref={surface} />
    {error ? <p role="alert">{tr('Preview unavailable. The file may be damaged or password protected.', 'Aperçu indisponible. Le fichier est peut-être endommagé ou protégé.')}</p> :
      !source ? <p role="status">{tr('Opening…','Ouverture…')}</p> :
      <div className="doc-tools">
        {count > 1 && <><button disabled={page===1} onClick={() => setPage(page-1)} aria-label={tr('Previous page','Page précédente')}>‹</button>
          <span>{page} / {count}</span>
          <button disabled={page===count} onClick={() => setPage(page+1)} aria-label={tr('Next page','Page suivante')}>›</button></>}
        <button disabled={zoom<=0.5} onClick={() => setZoom(zoom-.25)} aria-label={tr('Zoom out','Réduire')}>−</button>
        <span>{zoom*100}%</span><button disabled={zoom>=4} onClick={() => setZoom(zoom+.25)} aria-label={tr('Zoom in','Agrandir')}>+</button>
        <button onClick={() => {setZoom(1); setAngle(0); surface.current?.scrollTo(0,0)}}>{tr('Fit','Ajuster')}</button>
        <button onClick={() => setAngle((angle+90)%360)}>↻ {tr('Rotate','Pivoter')}</button>
      </div>}
  </dialog>
}

export default function Documents({ transfer }: { transfer: Transfer }) {
  const input = useRef<HTMLInputElement>(null)
  const [local, setLocal] = useState<File[]>([])
  const [pending, setPending] = useState<File[]>([])
  const [sharing, setSharing] = useState(false)
  const [open, setOpen] = useState<File>()
  const files = [...transfer.files].reverse().concat(local)
  function add(list: FileList) {
    const selected = Array.from(list)
    if (selected.length + local.length > 5 || selected.some(f => !acceptedFiles.split(',').includes(f.type) || !f.size || f.size > 10485760)) {
      transfer.setMessage(tr('Up to 5 local files. ', '5 fichiers locaux maximum. ') + formats)
      return
    }
    transfer.setMessage('')
    setPending(selected)
  }
  async function share() {
    setSharing(true)
    try {
      for (const file of pending) {
        if (!await transfer.send(file)) break
        setLocal(prev => [file, ...prev])
        setPending(prev => prev.slice(1))
      }
    } finally { setSharing(false) }
  }
  return <section id="documents" className="desk-docs" tabIndex={-1}
    onDragOver={e => e.preventDefault()} onDrop={e => {e.preventDefault(); add(e.dataTransfer.files)}}>
    <div><strong>Documents ({files.length})</strong>
      <input hidden ref={input} type="file" multiple accept={acceptedFiles} onChange={e => {if (e.target.files) add(e.target.files); e.target.value=''}}/>
      <button onClick={() => input.current?.click()}>+ {tr('Add','Ajouter')}</button></div>
    {!files.length && <small>{tr('Drop files here or receive them during the call.', 'Déposez des fichiers ici ou recevez-les pendant l’appel.')}<br/>{formats}</small>}
    {transfer.message && <small role="status">{transfer.message}</small>}
    {files.map((file,i) => {
      const mine = local.includes(file)
      return <article key={i}>
        <button className="doc-title" onClick={() => setOpen(file)}>{file.name}</button>
        <small>{mine ? tr('Sent','Envoyé') : tr('Received','Reçu')} · {Math.ceil(file.size/1024)} {tr('KB','Ko')}</small>
        <div><button onClick={() => setOpen(file)}>{tr('View','Voir')}</button>
          {mine ? <button onClick={() => setLocal(local.filter(f => f !== file))}>{tr('Remove','Retirer')}</button> :
            <button onClick={() => download(file)}>{tr('Download','Télécharger')}</button>}</div>
      </article>
    })}
    {pending.length > 0 && <StaffDialog kind="share" title={tr('Share Document', 'Partager un document')}
      cancel={() => { setPending([]); transfer.setMessage('') }} confirm={share} busy={sharing}
      disabled={!transfer.ready} confirmLabel={sharing ? tr('Sending…', 'Envoi…') : pending.length === 1 ? sendLabel : tr('Send files', 'Envoyer')}>
      <div className="selected-files">{pending.map((file, i) => <strong key={i}>{file.name}</strong>)}</div>
      {!transfer.ready && <p role="status">{tr('Waiting for the passenger to connect.', 'En attente du voyageur.')}</p>}
      {transfer.message && <p role="status">{transfer.message}</p>}
    </StaffDialog>}
    {open && <Viewer file={open} close={() => setOpen(undefined)} />}
  </section>
}
