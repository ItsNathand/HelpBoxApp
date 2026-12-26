type SupabaseCredentials = Pick<Env, 'SUPABASE_URL' | 'SUPABASE_SECRET_KEY'>

export async function checkSupabaseConnection(env: SupabaseCredentials): Promise<boolean> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return false

  try {
    const projectUrl = new URL(env.SUPABASE_URL)
    if (projectUrl.protocol !== 'https:' && projectUrl.hostname !== 'localhost') return false
    const key = env.SUPABASE_SECRET_KEY
    projectUrl.pathname = `${projectUrl.pathname.replace(/\/$/, '')}/rest/v1/`
    projectUrl.search = ''
    projectUrl.hash = ''

    const response = await fetch(projectUrl, {
      redirect: 'manual', signal: AbortSignal.timeout(5000),
      // Only legacy JWT keys belong in Authorization.
      headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}) },
    })
    await response.body?.cancel()
    return response.ok
  } catch {
    return false
  }
}

// The account emails in supabase/emails.ts are written in these languages.
export const languages = ['en', 'fr', 'de', 'es']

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
    const url = new URL('/auth/v1/user', env.SUPABASE_URL)
    if (url.protocol !== 'https:') return null
    const response = await fetch(url, {
      redirect: 'manual', signal: AbortSignal.timeout(6000),
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    })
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
    return { device, recordDevice, devices, id: user.id, language: user.user_metadata?.language, name: user.app_metadata.staff_name || user.email || '', away: user.app_metadata.staff_away === true, superstaff: user.app_metadata.superstaff === true && user.email?.toLowerCase() === 'root@example.test' }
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
  const url = new URL('/auth/v1/admin/users/' + encodeURIComponent(id), env.SUPABASE_URL)
  if (url.protocol !== 'https:') return false
  const key = env.SUPABASE_SECRET_KEY
  const response = await fetch(url, {
    method: 'PUT', redirect: 'manual', signal: AbortSignal.timeout(6000),
    headers: { apikey: key, ...(key.startsWith('eyJ') ? { Authorization: 'Bearer ' + key } : {}), 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  })
  await response.body?.cancel()
  return response.ok
}

// Only a project administrator can invite, so accepting an invitation sent from the
// Supabase dashboard grants staff access. Someone who was removed stays removed.
export async function acceptInvitation(env: SupabaseCredentials, token: string) {
  const response = await fetch(new URL('/auth/v1/user', env.SUPABASE_URL), {
    redirect: 'manual', signal: AbortSignal.timeout(6000), cache: 'no-store',
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + token },
  })
  if (!response.ok) return
  const user = await response.json<{ id: string; invited_at?: string; email_confirmed_at?: string; app_metadata?: { staff?: boolean } }>()
  if (!user.id || !user.invited_at || !user.email_confirmed_at || user.app_metadata?.staff !== undefined) return
  await updateStaff(env, user.id, { staff: true })
}

export async function revokeStaffSession(env: SupabaseCredentials, token: string) {
  const url = new URL('/auth/v1/logout?scope=local', env.SUPABASE_URL)
  if (url.protocol !== 'https:') return
  await fetch(url, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(5000),
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + token },
  })
}
