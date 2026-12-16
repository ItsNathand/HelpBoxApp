import { useState } from 'react'
import { useConnectionState, useLocalParticipant, useRemoteParticipants, useTracks } from '@livekit/components-react'
import { ConnectionState, Track } from 'livekit-client'
import { callUrl } from '../call-url.ts'
import { config } from '../config.ts'
import { t } from '../labels.ts'
import type { CallRole } from '../../protocol/rooms.ts'

export function useCall(room: string, role: CallRole) {
  const state = useConnectionState()
  const peers = useRemoteParticipants()
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: true })
  const { isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant()
  const [notice, setNotice] = useState('')
  const isAgent = role === 'agent'
  const ready = state === ConnectionState.Connected
  const hasPeers = peers.length > 0
  const waiting = !isAgent && ready && !hasPeers
  const status = ready
    ? hasPeers ? t.connected : isAgent ? t.waitingClient : t.waitingAgent
    : state === ConnectionState.Reconnecting || state === ConnectionState.SignalReconnecting
      ? t.reconnecting : t.connecting
  const remoteVideo = tracks.filter(track => !track.participant.isLocal && !track.publication.isMuted)
  const localVideo = tracks.find(track => track.participant.isLocal && !track.publication.isMuted)
  const invite = callUrl(room, isAgent ? 'client' : 'agent')
  const inviteTitle = isAgent ? t.clientCallLink : t.inviteAgent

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

  return {
    ready, waiting, hasPeers, status, remoteVideo, localVideo, invite, inviteTitle,
    isMicrophoneEnabled, isCameraEnabled, notice, copy, share,
    onDeviceError: () => setNotice(t.device),
  }
}

export type CallController = ReturnType<typeof useCall>
