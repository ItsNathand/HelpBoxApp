// The declared type comes from the browser. Check the leading bytes before storing.
export function matchesType(bytes: ArrayBuffer, type: string) {
  const text = String.fromCharCode(...new Uint8Array(bytes.slice(0, 12)))
  switch (type) {
    case 'image/png': return text.startsWith('\x89PNG\r\n\x1a\n')
    case 'image/jpeg': return text.startsWith('\xff\xd8\xff')
    case 'image/webp': return text.startsWith('RIFF') && text.slice(8) === 'WEBP'
    case 'application/pdf': return text.startsWith('%PDF-')
    default: return false
  }
}
