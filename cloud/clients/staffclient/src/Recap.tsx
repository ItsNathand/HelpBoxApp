import { useCallback, useEffect, useRef, useState } from 'react'
import { useRoomContext } from '@livekit/components-react'
import { RoomEvent } from 'livekit-client'
import { readRecap, recapLimit, recapTopic, saveRecap } from '../../webclient/src/recap.ts'
import { tr } from './staff-text.ts'

export default function Recap({ room, connected }: { room: string; connected: boolean }) {
  const liveRoom = useRoomContext()
  const [text, setText] = useState(() => readRecap(room))
  // What the passenger has. An untouched recap is never sent, so it cannot erase one.
  const sent = useRef('')
  const send = useCallback((again = false) => {
    const next = readRecap(room)
    if (!connected || (next === sent.current && !(again && next))) return
    const previous = sent.current
    sent.current = next
    liveRoom.localParticipant.publishData(new TextEncoder().encode(next), { reliable: true, topic: recapTopic })
      .catch(() => { sent.current = previous })
  }, [liveRoom, room, connected])

  useEffect(() => {
    const timer = window.setTimeout(() => send(), 400)
    return () => window.clearTimeout(timer)
  }, [send, text])

  useEffect(() => {
    // A passenger who joins again may have missed it.
    const resend = () => send(true)
    liveRoom.on(RoomEvent.ParticipantActive, resend)
    return () => { liveRoom.off(RoomEvent.ParticipantActive, resend) }
  }, [liveRoom, send])

  return <>
    <label htmlFor="desk-recap">{tr('Recap for the passenger')}</label>
    <textarea id="desk-recap" value={text} maxLength={recapLimit} aria-describedby="desk-recap-note"
      onChange={event => { saveRecap(room, event.target.value); setText(event.target.value) }} onBlur={() => send()} />
    <small id="desk-recap-note">{tr('Shown when the call ends. Write one step per line.')}</small>
  </>
}
