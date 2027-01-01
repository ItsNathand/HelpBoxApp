import { useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { tr } from './staff-text.ts'

// The handle's travel, as in integration-layout.css.
const travel = 92
// A press that moves less than this is a tap.
const tapSlop = 3

export default function StatusSwitch({ available, disabled, setAvailable }: {
  available: boolean
  disabled: boolean
  setAvailable: (next: boolean) => Promise<void>
}) {
  // Where the handle is held, from 0 (unavailable) to 1. Otherwise it shows the confirmed status.
  const [held, setHeld] = useState<number>()
  const [dragging, setDragging] = useState(false)
  const press = useRef({ x: 0, from: 0, moved: false })
  const slide = held ?? Number(available)
  const shown = slide >= .5

  async function choose(next: boolean) {
    // Stay on the chosen side while saving, then slide back if it was not saved.
    setHeld(Number(next))
    if (next !== available) await setAvailable(next)
    setHeld(undefined)
  }
  function start(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || !event.isPrimary || event.button) return
    event.currentTarget.setPointerCapture(event.pointerId)
    press.current = { x: event.clientX, from: Number(available), moved: false }
  }
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    const { x, from, moved } = press.current
    const distance = event.clientX - x
    if (!moved && Math.abs(distance) <= tapSlop) return
    press.current.moved = true
    setDragging(true)
    setHeld(Math.min(1, Math.max(0, from + distance / travel)))
  }
  function release() {
    if (!dragging) return
    setDragging(false)
    void choose(shown)
  }
  function cancel() {
    if (!dragging) return
    setDragging(false)
    setHeld(undefined)
  }

  return <button className="desk-switch" role="switch" aria-checked={shown} disabled={disabled}
    data-dragging={dragging || undefined} style={{ '--slide': slide } as CSSProperties}
    onPointerDown={start} onPointerMove={move} onPointerUp={release} onPointerCancel={cancel}
    onClick={event => {
      // A drag ends with a click too. Keyboard clicks have no detail.
      if (event.detail && press.current.moved) return
      void choose(!available)
    }}><span>{shown ? tr('Available') : tr('Unavailable')}</span><i /></button>
}
