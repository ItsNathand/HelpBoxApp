export type CameraFacing = 'user' | 'environment'

export function cameraFacing(label: string, mode?: string): CameraFacing | undefined {
  if (mode === 'user' || mode === 'environment') return mode
  if (/\b(front|facetime|selfie|avant|frontal)\b/i.test(label)) return 'user'
  if (/\b(back|rear|environment|arrière|arriere)\b/i.test(label)) return 'environment'
}

export function cameraOptions(devices: MediaDeviceInfo[]) {
  const cameras = new Map<string, CameraFacing | undefined>()
  for (const device of devices) {
    if (device.kind !== 'videoinput' || !device.deviceId || device.deviceId === 'default') continue
    const modes = (device as InputDeviceInfo).getCapabilities?.().facingMode
    cameras.set(device.deviceId, cameraFacing(device.label, modes?.length === 1 ? modes[0] : undefined))
  }
  return cameras
}

export function canChangeFacing(cameras: Map<string, CameraFacing | undefined>) {
  if (cameras.size < 2) return false
  const sides = new Set(cameras.values())
  return sides.has(undefined) || sides.size > 1
}

export function oppositeFacing(current: CameraFacing): CameraFacing {
  return current === 'user' ? 'environment' : 'user'
}
