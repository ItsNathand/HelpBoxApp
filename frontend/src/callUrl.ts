const roomPrefix = 'helpbox-test-'
const callPath = /^\/call\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/?$/i

export function roomFromUrl(url: URL): string {
  const match = url.pathname.match(callPath)
  return match ? roomPrefix + match[1].toLowerCase() : url.searchParams.get('room') || ''
}

export function callUrl(room: string): URL {
  return new URL('/call/' + room.replace(roomPrefix, ''), location.origin)
}
