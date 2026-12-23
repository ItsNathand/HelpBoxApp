import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

type Props = {
  kind: 'end' | 'signout' | 'share'
  title: string
  children?: ReactNode
  cancelLabel?: string
  confirmLabel: string
  busy?: boolean
  disabled?: boolean
  cancel: () => void
  confirm: () => void
}

export default function StaffDialog({ kind, title, children, cancelLabel, confirmLabel, busy, disabled, cancel, confirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className="desk-confirm" data-kind={kind} aria-labelledby={kind + '-title'}
    aria-describedby={children ? kind + '-description' : undefined}
    onCancel={event => { event.preventDefault(); if (!busy) cancel() }}>
    <h2 id={kind + '-title'}>{title}</h2>
    {children && <div id={kind + '-description'}>{children}</div>}
    <div className="confirm-actions">
      <button type="button" autoFocus disabled={busy} onClick={cancel}>
        {cancelLabel ?? (navigator.language.startsWith('fr') ? 'Annuler' : 'Cancel')}
      </button>
      <button type="button" disabled={busy || disabled} onClick={confirm}>{confirmLabel}</button>
    </div>
  </dialog>
}
