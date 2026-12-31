import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { useConnectionState, useLocalParticipant, useRemoteParticipants, useRoomContext, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import type { LocalTrack } from 'livekit-client'
import { cameraFacing, cameraOptions, canChangeFacing, oppositeFacing } from './camera-facing.ts'
import type { CameraFacing } from './camera-facing.ts'
import { callUrl } from '../call-url.ts'
import { config } from '../config.ts'
import { t } from '../labels.ts'
import type { CallRole } from '../rooms.ts'

export function useCall(room: string, role: CallRole, autoStartMedia = config.demoClient && role === 'client') {
  const state = useConnectionState()
  const roomContext = useRoomContext()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera, Track.Source.ScreenShare], { onlySubscribed: true })
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const isAgent = role === 'agent'
  const [requestingMedia, setRequestingMedia] = useState(false)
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

  const mediaActive = isCameraEnabled || isMicrophoneEnabled
  const facing = useRef<CameraFacing>('user')

  async function toggleCameraAndMic() {
    if (requestingMedia || (!ready && !mediaActive)) return
    setRequestingMedia(true)
    setNotice('')
    async function release(track: LocalTrack) {
      track.stop()
      await localParticipant.unpublishTrack(track, true)
    }
    try {
      if (mediaActive) {
        const results = await Promise.allSettled([Track.Source.Camera, Track.Source.Microphone].map(async source => {
          const track = localParticipant.getTrackPublication(source)?.track
          if (track) await release(track)
        }))
        if (results.some(result => result.status === 'rejected')) setNotice(t.device)
        return
      }
      facing.current = 'user'
      const media = await localParticipant.createTracks({ audio: true, video: { facingMode: 'user' } })
      if (roomContext.state !== ConnectionState.Connected || media.length !== 2) {
        media.forEach(track => track.stop())
        setNotice(t.device)
        return
      }
      const results = await Promise.allSettled(media.map(track => localParticipant.publishTrack(track)))
      if (results.some(result => result.status === 'rejected')) {
        // Never leave one device broadcasting after a partial failure.
        await Promise.allSettled(media.map(release))
        setNotice(t.device)
      }
    } catch {
      setNotice(t.device)
    } finally {
      setRequestingMedia(false)
    }
  }

  // The browser or OS can revoke just one device after publication.
  const stopUnpairedMedia = useEffectEvent(() => {
    if (isCameraEnabled !== isMicrophoneEnabled && !requestingMedia) void toggleCameraAndMic()
  })
  useEffect(() => {
    if (!(isAgent ? config.demoStaff : config.demoClient) || requestingMedia || isCameraEnabled === isMicrophoneEnabled) return
    const timer = window.setTimeout(stopUnpairedMedia, 0)
    return () => window.clearTimeout(timer)
  }, [isAgent, requestingMedia, isCameraEnabled, isMicrophoneEnabled])

  const attemptedRoom = useRef<string | null>(null)
  const activateOnEntry = useEffectEvent(() => {
    if (!mediaActive && !requestingMedia) void toggleCameraAndMic()
  })
  useEffect(() => {
    // A reconnect must respect a denial or a manual switch-off.
    if (!autoStartMedia || !ready || attemptedRoom.current === room) return
    attemptedRoom.current = room
    activateOnEntry()
  }, [autoStartMedia, ready, room])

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

  const [cameras, setCameras] = useState(() => cameraOptions([]))
  const [flipping, setFlipping] = useState(false)
  useEffect(() => {
    const devices = navigator.mediaDevices
    if (isAgent || !isCameraEnabled || !devices?.enumerateDevices) return
    let revision = 0
    async function refresh() {
      const current = ++revision
      try {
        const inputs = await devices.enumerateDevices()
        if (current !== revision) return
        setCameras(cameraOptions(inputs))
      } catch {
        if (current === revision) setCameras(cameraOptions([]))
      }
    }
    void refresh()
    devices.addEventListener('devicechange', refresh)
    return () => {
      revision++
      devices.removeEventListener('devicechange', refresh)
      setCameras(cameraOptions([]))
    }
  }, [isAgent, isCameraEnabled])

  const canFlipCamera = ready && isCameraEnabled && !flipping && !requestingMedia && canChangeFacing(cameras)

  async function switchCamera() {
    if (!canFlipCamera) return
    try {
      const cameraTrack = localParticipant.getTrackPublication(Track.Source.Camera)?.track
      if (!cameraTrack) {
        setNotice(t.noCameraSwitch)
        return
      }
      const track = cameraTrack.mediaStreamTrack
      const settings = track.getSettings()
      const current = cameraFacing(track.label, settings.facingMode)
        ?? cameras.get(settings.deviceId ?? '') ?? facing.current
      const next = oppositeFacing(current)
      setFlipping(true)
      // Let the phone select its default lens on the requested side.
      if (navigator.mediaDevices.getSupportedConstraints().facingMode) {
        await cameraTrack.restartTrack({ facingMode: next })
      } else {
        const target = [...cameras].find(([id, side]) => id !== settings.deviceId && side === next)
        if (!target) {
          setNotice(t.noCameraSwitch)
          return
        }
        await cameraTrack.restartTrack({ deviceId: { exact: target[0] } })
      }
      const updated = cameraTrack.mediaStreamTrack
      const actual = updated.getSettings()
      facing.current = cameraFacing(updated.label, actual.facingMode) ?? cameras.get(actual.deviceId ?? '')
        ?? (settings.deviceId && settings.deviceId === actual.deviceId ? current : next)
      setNotice(facing.current === next ? t.cameraSwitched : t.noCameraSwitch)
    } catch { setNotice(t.device) }
    finally { setFlipping(false) }
  }

  return {
    ready, requestingMedia, waiting, hasPeers, status, remoteVideo, remoteScreen, localVideo, invite, inviteTitle,
    isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled,
    notice, copy, share, switchCamera, canFlipCamera, mediaActive, toggleCameraAndMic,
    onDeviceError: () => setNotice(t.device),
  }
}

export type CallController = ReturnType<typeof useCall>
