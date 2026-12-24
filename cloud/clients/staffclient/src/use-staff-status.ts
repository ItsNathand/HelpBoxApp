import { useCallback, useEffect, useRef, useState } from 'react'
import { timeoutSignal } from '../../webclient/src/abort-signal.ts'

const visibleMs = 2000
// A hidden tab can still be ringing, so it keeps following the shared status.
const hiddenMs = 5000

// The status belongs to the staff account and the server enforces it.
// This only shows what the server confirmed, on every tab and device.
export function useStaffStatus(inCall: boolean, expired: () => void) {
  const [name, setName] = useState('')
  const [devices, setDevices] = useState(0)
  const [available, show] = useState<boolean>()
  const [saving, setSaving] = useState(false)
  const change = useRef(0)
  const recheck = useRef(() => {})
  const calling = useRef(inCall)
  useEffect(() => { calling.current = inCall }, [inCall])

  useEffect(() => {
    let active = true
    let timer = 0
    let checking = false
    async function check() {
      if (checking) return
      checking = true
      window.clearTimeout(timer)
      const before = change.current
      try {
        const response = await fetch('/staff-session', { cache: 'no-store', signal: timeoutSignal(10000) })
        if (!active) return
        // Never drop a live call because the sign-in ended elsewhere.
        if (response.status === 401 && !calling.current) return expired()
        if (response.ok) {
          setName(decodeURIComponent(response.headers.get('X-Staff-Name') || ''))
          setDevices(Number(response.headers.get('X-Staff-Devices')))
          // Ignore an answer that was requested before the latest change here.
          if (before === change.current) show(response.headers.get('X-Staff-Away') !== '1')
        }
      } catch {
        // Keep the last confirmed status and try again.
      } finally {
        checking = false
      }
      if (active) timer = window.setTimeout(check, document.visibilityState === 'visible' ? visibleMs : hiddenMs)
    }
    const onVisible = () => { if (document.visibilityState === 'visible') void check() }
    document.addEventListener('visibilitychange', onVisible)
    recheck.current = () => { void check() }
    void check()
    return () => {
      active = false
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [expired])

  const setAvailable = useCallback(async (next: boolean) => {
    setSaving(true)
    const saved = await fetch('/staff-session?away=' + (next ? '0' : '1'), {
      method: 'PUT', signal: timeoutSignal(10000),
    }).then(response => response.ok, () => false)
    change.current++
    if (saved) show(next)
    setSaving(false)
  }, [])

  const refresh = useCallback(() => recheck.current(), [])

  return { name, devices, available, saving, setAvailable, refresh }
}
