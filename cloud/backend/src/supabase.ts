type SupabaseCredentials = { SUPABASE_URL: string; SUPABASE_SECRET_KEY: string }

// Every server request to Supabase. A user's token replaces the secret key's access.
export async function supabase(env: SupabaseCredentials, path: string, { token, timeout = 6000, json, ...init }: RequestInit & {
  token?: string; timeout?: number; json?: unknown
} = {}) {
  const key = env.SUPABASE_SECRET_KEY
  const url = new URL(path, env.SUPABASE_URL)
  if (url.protocol !== 'https:') throw new Error('Supabase needs HTTPS')
  const headers = new Headers(init.headers)
  headers.set('apikey', key)
  // Only legacy JWT keys belong in Authorization.
  if (token || key.startsWith('eyJ')) headers.set('Authorization', 'Bearer ' + (token ?? key))
  if (json !== undefined) headers.set('Content-Type', 'application/json')
  return fetch(url, {
    redirect: 'manual', signal: AbortSignal.timeout(timeout), ...init, headers,
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  })
}

export async function checkSupabaseConnection(env: SupabaseCredentials): Promise<boolean> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return false
  try {
    const response = await supabase(env, '/rest/v1/', { timeout: 5000 })
    await response.body?.cancel()
    return response.ok
  } catch {
    return false
  }
}

// The sign-in, recovery and password requests of a visitor. Supabase limits attempts per
// address, so it needs the visitor's address instead of this server's.
function visitorRequest(env: SupabaseCredentials, address: string | undefined, path: string, method: string, json: object, token?: string) {
  return supabase(env, '/auth/v1/' + path, {
    method, json, token, timeout: 10000, cache: 'no-store', headers: address ? { 'Sb-Forwarded-For': address } : {},
  })
}

// Returns the access token, or the status that explains why there is none.
export async function signInWithPassword(env: SupabaseCredentials, address: string | undefined, email: string, password: string): Promise<string | 401 | 429 | 503> {
  const response = await visitorRequest(env, address, 'token?grant_type=password', 'POST', { email, password })
  if (!response.ok) return response.status === 429 ? 429 : response.status >= 500 ? 503 : 401
  return (await response.json<{ access_token?: string }>()).access_token || 503
}

// The answer never says whether the address has an account.
export async function requestPasswordReset(env: SupabaseCredentials, address: string | undefined, email: string, returnTo: string) {
  const response = await visitorRequest(env, address, 'recover?redirect_to=' + encodeURIComponent(returnTo), 'POST', { email })
  return response.ok ? 204 : response.status === 429 ? 429 : 503
}

// The token comes from an invitation or password email.
export async function choosePassword(env: SupabaseCredentials, address: string | undefined, token: string, password: string) {
  const response = await visitorRequest(env, address, 'user', 'PUT', { password }, token)
  if (response.ok) return 204
  if (response.status === 401 || response.status === 403) return 401
  const { error_code: code } = await response.json<{ error_code?: string }>().catch(() => ({ error_code: '' }))
  // Retrying after a lost answer repeats the password that was just saved.
  return code === 'same_password' ? 204 : code === 'weak_password' ? 422 : 503
}

// The account emails in supabase/emails.ts are written in these languages.
export const languages = ['en', 'fr', 'de', 'es']

// The one account that manages staff and ads.
export const superstaffEmail = 'root@example.test'

// When each sign-in last had the staff page open, in seconds.
type Devices = Record<string, number>
export const maxDevices = 2
// Browsers slow a hidden tab to one check a minute, so allow a few to be missed.
const connectedSeconds = 180
const recordEverySeconds = 45

// Only read claims from a token that Supabase has already accepted.
export function deviceOf(token: string) {
  try {
    const { session_id: id } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof id === 'string' ? id : undefined
  } catch {
    return undefined
  }
}

// A rejected credential returns null. A transient Auth outage returns undefined
// so a temporary failure does not sign out an approved agent.
export async function verifySupabaseAccessToken(env: SupabaseCredentials, accessToken: string): Promise<{ id: string; name: string; away: boolean; superstaff: boolean; language?: string; device?: string; recordDevice: boolean; devices: Devices } | null | undefined> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY || !accessToken) return null

  try {
    const response = await supabase(env, '/auth/v1/user', { token: accessToken, cache: 'no-store' })
    if (response.status === 429 || response.status >= 500) return undefined
    if (!response.ok) return null
    const user = await response.json<{ id: string; email?: string; email_confirmed_at?: string; is_anonymous?: boolean; banned_until?: string; user_metadata?: { language?: string }; app_metadata?: { staff?: boolean; superstaff?: boolean; staff_name?: string; staff_away?: boolean; staff_devices?: Devices } }>()
    // Only Supabase administrators can set app_metadata. Never trust user_metadata.
    if (!user.id || !user.email_confirmed_at || user.is_anonymous || user.app_metadata?.staff !== true) return null
    if (user.banned_until && !(Date.parse(user.banned_until) <= Date.now())) return null
    // A device counts while its page keeps checking in, not for as long as it is signed in.
    const device = deviceOf(accessToken)
    const now = Math.floor(Date.now() / 1000)
    const listed = user.app_metadata.staff_devices || {}
    const devices = Object.fromEntries(Object.entries(listed).filter(([, seen]) => seen > now - connectedSeconds && seen <= now + 60))
    const recordDevice = Boolean(device && !(devices[device] > now - recordEverySeconds))
    if (device) devices[device] = now
    return { device, recordDevice, devices, id: user.id, language: user.user_metadata?.language, name: user.app_metadata.staff_name || user.email || '', away: user.app_metadata.staff_away === true, superstaff: user.app_metadata.superstaff === true && user.email?.toLowerCase() === superstaffEmail }
  } catch {
    return undefined
  }
}

// Stored on the account so every session of the same agent shares it.
// Supabase merges app_metadata by key, so the staff role is left untouched.
export function updateStaff(env: SupabaseCredentials, id: string, values: { staff: true } | { staff_away: boolean } | { staff_devices: Devices }) {
  return updateUser(env, id, { app_metadata: values })
}

// The preferred language decides the language of account emails. It grants nothing,
// so it lives in user_metadata, which Supabase passes to the email templates.
export function saveLanguage(env: SupabaseCredentials, id: string, language: string) {
  return updateUser(env, id, { user_metadata: { language } })
}

async function updateUser(env: SupabaseCredentials, id: string, values: object) {
  const response = await supabase(env, '/auth/v1/admin/users/' + encodeURIComponent(id), { method: 'PUT', json: values })
  await response.body?.cancel()
  return response.ok
}

// Only a project administrator can invite, so accepting an invitation sent from the
// Supabase dashboard grants staff access. Someone who was removed stays removed.
export async function acceptInvitation(env: SupabaseCredentials, token: string) {
  const response = await supabase(env, '/auth/v1/user', { token, cache: 'no-store' })
  if (!response.ok) return
  const user = await response.json<{ id: string; invited_at?: string; email_confirmed_at?: string; app_metadata?: { staff?: boolean } }>()
  if (!user.id || !user.invited_at || !user.email_confirmed_at || user.app_metadata?.staff !== undefined) return
  await updateStaff(env, user.id, { staff: true })
}

export function revokeStaffSession(env: SupabaseCredentials, token: string) {
  return supabase(env, '/auth/v1/logout?scope=local', { method: 'POST', token, timeout: 5000 })
}
