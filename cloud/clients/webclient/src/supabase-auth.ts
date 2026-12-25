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

export type EmailLink = { token: string } | { expired: true }

// Supabase adds the result of an emailed link to the address after #.
export function readEmailLink(hash: string): EmailLink | undefined {
  const values = new URLSearchParams(hash.replace(/^#/, ''))
  const token = values.get('access_token')
  if (token && ['invite', 'recovery'].includes(values.get('type') || '')) return { token }
  if (values.has('error_code') && values.has('error')) return { expired: true }
}

// The answer never says whether the address has an account.
export async function requestPasswordReset(email: string): Promise<'sent' | 'limit' | 'failed'> {
  const response = await fetch(`${baseUrl}/auth/v1/recover?redirect_to=${encodeURIComponent(location.origin + '/')}`, {
    method: 'POST', cache: 'no-store', redirect: 'error',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }), signal: timeoutSignal(20000),
  }).catch(() => undefined)
  return response?.ok ? 'sent' : response?.status === 429 ? 'limit' : 'failed'
}

export async function choosePassword(token: string, password: string): Promise<'saved' | 'weak' | 'expired' | 'failed'> {
  const response = await fetch(`${baseUrl}/auth/v1/user`, {
    method: 'PUT', cache: 'no-store', redirect: 'error',
    headers: { ...headers, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }), signal: timeoutSignal(20000),
  }).catch(() => undefined)
  if (response?.ok) return 'saved'
  if (response?.status === 401 || response?.status === 403) return 'expired'
  const { error_code: code } = await response?.json().catch(() => ({})) ?? {}
  // Retrying after a lost answer repeats the password that was just saved.
  return code === 'same_password' ? 'saved' : code === 'weak_password' ? 'weak' : 'failed'
}

export function endStaffSession(token: string) {
  void fetch(`${baseUrl}/auth/v1/logout?scope=local`, {
    method: 'POST', headers: { ...headers, Authorization: 'Bearer ' + token },
    keepalive: true, signal: timeoutSignal(10000),
  }).catch(() => {})
}

// Supabase handles the password directly. Only the initial exchange uses a bearer token.
export async function demoSession(method: 'GET' | 'POST' | 'DELETE', token?: string, invited = false) {
  const response = await fetch(invited ? '/staff-session?invited=1' : '/staff-session', {
    method, cache: 'no-store', credentials: 'same-origin', redirect: 'error',
    headers: token ? { Authorization: 'Bearer ' + token } : {},
    signal: timeoutSignal(10000),
  })
  return response.status === 204
}
