import { useEffect, useState } from 'react'
import { useConnectionState, useLocalParticipant, useRemoteParticipants, useRoomContext, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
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
  const [cameraInputs, setCameraInputs] = useState<MediaDeviceInfo[]>([])
  const isAgent = role === 'agent'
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
    let active = true
    const refresh = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        if (active) setCameraInputs(devices.filter(device => device.kind === 'videoinput'))
      } catch { /* Camera switching remains unavailable until device access succeeds. */ }
    }
    void refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => {
      active = false
      navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
    }
  }, [ready, isCameraEnabled])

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

  async function switchCamera() {
    if (!ready || !isCameraEnabled) return
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const cameras = devices.filter(device => device.kind === 'videoinput')
      if (cameras.length < 2) {
        setNotice(t.noCameraSwitch)
        return
      }
      const currentDeviceId = localParticipant.getTrackPublication(Track.Source.Camera)
        ?.track?.mediaStreamTrack.getSettings().deviceId
      const currentIndex = cameras.findIndex(device => device.deviceId === currentDeviceId)
      const next = cameras[(currentIndex + 1) % cameras.length]
      await roomContext.switchActiveDevice('videoinput', next.deviceId, true)
      setCameraInputs(cameras)
      setNotice(t.cameraSwitched)
    } catch { setNotice(t.device) }
  }

  return {
    ready, waiting, hasPeers, status, remoteVideo, remoteScreen, localVideo, invite, inviteTitle,
    isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled, cameraInputs,
    notice, copy, share, switchCamera,
    onDeviceError: () => setNotice(t.device),
  }
}

export type CallController = ReturnType<typeof useCall>
