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

// A rejected credential returns null. A transient Auth outage returns undefined
// so a temporary failure does not sign out an approved agent.
export async function verifySupabaseAccessToken(env: SupabaseCredentials, accessToken: string): Promise<{ id: string; name: string; superstaff: boolean } | null | undefined> {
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
    const user = await response.json<{ id: string; email?: string; email_confirmed_at?: string; is_anonymous?: boolean; banned_until?: string; app_metadata?: { staff?: boolean; superstaff?: boolean; staff_name?: string } }>()
    // Only Supabase administrators can set app_metadata. Never trust user_metadata.
    if (!user.id || !user.email_confirmed_at || user.is_anonymous || user.app_metadata?.staff !== true) return null
    if (user.banned_until && !(Date.parse(user.banned_until) <= Date.now())) return null
    return { id: user.id, name: user.app_metadata.staff_name || user.email || '', superstaff: user.app_metadata.superstaff === true && user.email?.toLowerCase() === 'root@example.test' }
  } catch {
    return undefined
  }
}

export async function revokeStaffSession(env: SupabaseCredentials, token: string) {
  const url = new URL('/auth/v1/logout?scope=local', env.SUPABASE_URL)
  if (url.protocol !== 'https:') return
  await fetch(url, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(5000),
    headers: { apikey: env.SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + token },
  })
}
