export const reconnectWindowSeconds = 30
// Tells the waiting caller that an agent pressed Answer.
export const answeredTopic = 'helpbox-answered'
export type CallRole = 'client' | 'agent'

const uuidPattern = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
const uuid = new RegExp(`^${uuidPattern}$`)
const callPath = new RegExp(`^/(?:(?:fr|es|de|pl)/)?(?:agent/)?call/(${uuidPattern})/?$`, 'i')

export function createRoomCodec(prefix: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*-$/.test(prefix)) throw new Error('Invalid room prefix')

  function isRoom(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith(prefix) && uuid.test(value.slice(prefix.length))
  }

  function fromUrl(url: URL): string {
    const match = url.pathname.match(callPath)
    if (match) return prefix + match[1].toLowerCase()
    const room = url.searchParams.get('room')?.toLowerCase()
    return isRoom(room) ? room : ''
  }

  function fromInput(value: string, origin: string): string {
    const input = value.trim()
    if (isRoom(input.toLowerCase())) return input.toLowerCase()
    if (uuid.test(input.toLowerCase())) return prefix + input.toLowerCase()
    try { return fromUrl(new URL(input, origin)) }
    catch { return '' }
  }

  function path(room: string): string {
    if (!isRoom(room)) throw new Error('Invalid room name')
    return '/call/' + room.slice(prefix.length).toLowerCase()
  }

  return { prefix, isRoom, fromUrl, fromInput, path, create: () => prefix + crypto.randomUUID() }
}

export type RoomCodec = ReturnType<typeof createRoomCodec>
