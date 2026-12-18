import { useEffect, useState } from 'react'
import { useConnectionState, useLocalParticipant, useRemoteParticipants, useRoomContext, useTracks } from '@livekit/components-react'
import { ConnectionState, RoomEvent, Track } from 'livekit-client'
import type { LocalTrack } from 'livekit-client'
import { callUrl } from '../call-url.ts'
import { config } from '../config.ts'
import { t } from '../labels.ts'
import type { CallRole } from '../rooms.ts'

export function useCall(room: string, role: CallRole) {
  const state = useConnectionState()
  const roomContext = useRoomContext()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: true })
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const isAgent = role === 'agent'
  const requestMedia = !isAgent && Boolean(config.requestMediaOnEntry)
  const [requestingMedia, setRequestingMedia] = useState(requestMedia)
  const ready = state === ConnectionState.Connected
  const hasPeers = peers.length > 0
  const waiting = !isAgent && ready && !hasPeers
  const status = ready
    ? hasPeers ? t.connected : isAgent ? t.waitingClient : t.waitingAgent
    : state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting
      ? t.reconnecting : t.connecting
  const remoteVideo = tracks.filter(track => !track.participant.isLocal
    && track.source === Track.Source.Camera && !track.publication.isMuted)
  const remoteScreen = tracks.find(track => !track.participant.isLocal
    && track.source === Track.Source.ScreenShare && !track.publication.isMuted)
  const localVideo = tracks.find(track => track.participant.isLocal
    && track.source === Track.Source.Camera && !track.publication.isMuted)
  const invite = callUrl(room, isAgent ? 'client' : 'agent')
  const inviteTitle = isAgent ? t.clientCallLink : t.inviteAgent

  useEffect(() => {
    if (!requestMedia) return
    let active = true
    let tracks: LocalTrack[] = []

    async function publish() {
      const results = await Promise.allSettled(tracks.map(track => localParticipant.publishTrack(track)))
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          tracks[index].stop()
          if (active) setNotice(t.device)
        }
      })
      if (active) setRequestingMedia(false)
    }

    async function requestDevices() {
      if (!active) return
      try {
        tracks = await localParticipant.createTracks({ audio: true, video: true })
        if (!active) {
          tracks.forEach(track => track.stop())
          return
        }
        if (roomContext.state === ConnectionState.Connected) await publish()
        else roomContext.once(RoomEvent.Connected, publish)
      } catch {
        if (active) {
          setNotice(t.device)
          setRequestingMedia(false)
        }
      }
    }

    // Let React finish mounting before opening the browser permission prompt.
    queueMicrotask(requestDevices)
    return () => {
      active = false
      roomContext.off(RoomEvent.Connected, publish)
      tracks.forEach(track => track.stop())
    }
  }, [requestMedia, localParticipant, roomContext])

  async function copy() {
    try { await navigator.clipboard.writeText(invite.href); setNotice(t.copied) }
    catch { setNotice(t.copyError) }
  }

  async function share() {
    if (!navigator.share) return copy()
    try { await navigator.share({ title: config.brand, url: invite.href }) }
    catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
    }
  }

  const [cameraIds, setCameraIds] = useState<string[]>([])
  useEffect(() => {
    const devices = navigator.mediaDevices
    if (isAgent || !isCameraEnabled || !devices?.enumerateDevices) return
    let revision = 0
    async function refresh() {
      const current = ++revision
      try {
        const inputs = await devices.enumerateDevices()
        if (current !== revision) return
        setCameraIds([...new Set(inputs.filter(d => d.kind === 'videoinput' && d.deviceId && d.deviceId !== 'default')
          .map(d => d.deviceId))])
      } catch {
        if (current === revision) setCameraIds([])
      }
    }
    void refresh()
    devices.addEventListener('devicechange', refresh)
    return () => {
      revision++
      devices.removeEventListener('devicechange', refresh)
      setCameraIds([])
    }
  }, [isAgent, isCameraEnabled])

  const canFlipCamera = ready && isCameraEnabled && cameraIds.length > 1

  async function switchCamera() {
    if (!canFlipCamera) return
    try {
      const cameraTrack = localParticipant.getTrackPublication(Track.Source.Camera)?.track
      if (!cameraTrack) {
        setNotice(t.noCameraSwitch)
        return
      }
      const current = cameraTrack.mediaStreamTrack.getSettings().deviceId
      const index = current ? cameraIds.indexOf(current) : -1
      const next = cameraIds[(index + 1) % cameraIds.length]
      await cameraTrack.restartTrack({ deviceId: { exact: next } })
      setNotice(t.cameraSwitched)
    } catch { setNotice(t.device) }
  }

  return {
    ready, requestingMedia, waiting, hasPeers, status, remoteVideo, remoteScreen, localVideo, invite, inviteTitle,
    isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled,
    notice, copy, share, switchCamera, canFlipCamera,
    onDeviceError: () => setNotice(t.device),
  }
}

export type CallController = ReturnType<typeof useCall>
