export interface BoxCall {
  id: string
  url: string
  token: string
}

export class BoxApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status: number, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export async function createBoxCall(
  apiUrl = 'https://box.demo.helpbox.live',
  fetchImpl: typeof fetch = globalThis.fetch,
): Promise<BoxCall> {
  let response: Response
  try {
    response = await fetchImpl(apiUrl.replace(/\/$/, '') + '/calls', {
      method: 'POST',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
  } catch {
    throw new BoxApiError('The box API is unreachable', 503, 'network_error')
  }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const code = typeof body === 'object' && body !== null && 'error' in body
      ? String(body.error)
      : 'unavailable'
    throw new BoxApiError(`The box API returned ${response.status}`, response.status, code)
  }

  if (typeof body !== 'object' || body === null
    || !('id' in body) || typeof body.id !== 'string'
    || !('url' in body) || typeof body.url !== 'string'
    || !('token' in body) || typeof body.token !== 'string'
  ) {
    throw new BoxApiError('The box API returned an invalid call', 502, 'invalid_response')
  }

  return { id: body.id, url: body.url, token: body.token }
}
