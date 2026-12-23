import { timeoutSignal } from './abort-signal.ts'

declare const __HELPBOX_SUPABASE__: { url: string; publishableKey: string }

const baseUrl = __HELPBOX_SUPABASE__.url.replace(/\/$/, '')
const headers = { apikey: __HELPBOX_SUPABASE__.publishableKey }

interface AuthResponse {
  access_token: string
  expires_in: number
}

export async function signInWithPassword(email: string, password: string): Promise<string> {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST', cache: 'no-store', redirect: 'error',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: timeoutSignal(20000),
  })
  if (!response.ok) throw new Error('Invalid email or password.')
  const session: AuthResponse = await response.json()
  if (!session.access_token) throw new Error('Sign-in could not be completed.')
  return session.access_token
}

export async function isValidSession(accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: timeoutSignal(10000),
    })
    if (!response.ok) return false
    const user = await response.json()
    return Boolean(user.id && user.email_confirmed_at && !user.is_anonymous && user.app_metadata?.staff === true)
  } catch {
    return false
  }
}

export function endStaffSession(token: string) {
  void fetch(`${baseUrl}/auth/v1/logout?scope=local`, {
    method: 'POST', headers: { ...headers, Authorization: 'Bearer ' + token },
    keepalive: true, signal: timeoutSignal(10000),
  }).catch(() => {})
}

// Supabase handles the password directly. Only the initial exchange uses a bearer token.
export async function demoSession(method: 'GET' | 'POST' | 'DELETE', token?: string) {
  const response = await fetch('/staff-session', {
    method, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    signal: timeoutSignal(10000),
  })
  return response.status === 204
}
