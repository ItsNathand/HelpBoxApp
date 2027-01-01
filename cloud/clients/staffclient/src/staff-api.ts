import { timeoutSignal } from '../../shared/src/abort-signal.ts'

// The status of the answer, or 0 when the server could not be reached.
function send(method: string, path: string, body?: object) {
  return fetch(path, {
    method, cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: timeoutSignal(30000),
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).then(response => response.status, () => 0)
}

export const hasSession = async () => await send('GET', '/staff-session') === 204
export const endSession = async () => await send('DELETE', '/staff-session') === 204

export async function signIn(email: string, password: string): Promise<'signed-in' | 'invalid' | 'unverified'> {
  const status = await send('POST', '/staff-session', { email, password })
  return status === 204 ? 'signed-in' : status === 403 || status === 503 ? 'unverified' : 'invalid'
}

export async function requestPasswordReset(email: string): Promise<'sent' | 'limit' | 'failed'> {
  const status = await send('POST', '/staff-password', { email })
  return status === 204 ? 'sent' : status === 429 ? 'limit' : 'failed'
}

// Saves the password and signs in.
export async function choosePassword(token: string, password: string): Promise<'signed-in' | 'expired' | 'weak' | 'unverified' | 'failed'> {
  const status = await send('PUT', '/staff-password', { token, password })
  return status === 204 ? 'signed-in' : status === 401 ? 'expired' : status === 422 ? 'weak' : status === 403 ? 'unverified' : 'failed'
}
