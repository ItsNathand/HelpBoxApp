import { config } from './config.ts'
declare const __HELPBOX_SUPABASE__: { url: string; publishableKey: string }

const baseUrl = __HELPBOX_SUPABASE__.url.replace(/\/$/, '')
const headers = { apikey: __HELPBOX_SUPABASE__.publishableKey }

interface AuthResponse {
  access_token: string
  expires_in: number
}

export async function signInWithPassword(email: string, password: string): Promise<string> {
  const response = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(20000),
  })
  if (!response.ok) throw new Error('Invalid email or password.')
  const session: AuthResponse = await response.json()
  if (!session.access_token) throw new Error('Sign-in could not be completed.')
  return session.access_token
}

export async function isValidSession(accessToken: string): Promise<boolean> {
  try {
    if (config.demoStaff) {
      const session = await fetch('/staff-session', {
        headers: { Authorization: 'Bearer ' + accessToken },
        cache: 'no-store', signal: AbortSignal.timeout(10000),
      })
      return session.status === 204
    }
    const response = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: { ...headers, Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
    return response.ok
  } catch {
    return false
  }
}

export function endStaffSession(token: string) {
  void fetch(`${baseUrl}/auth/v1/logout?scope=local`, {
    method: 'POST', headers: { ...headers, Authorization: 'Bearer ' + token },
    keepalive: true, signal: AbortSignal.timeout(10000),
  }).catch(() => {})
}
