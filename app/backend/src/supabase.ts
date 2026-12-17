type SupabaseCredentials = Pick<Env, 'SUPABASE_URL' | 'SUPABASE_SECRET_KEY'>

export async function checkSupabaseConnection(env: SupabaseCredentials): Promise<boolean> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) return false

  try {
    const projectUrl = new URL(env.SUPABASE_URL)
    if (projectUrl.protocol !== 'https:' && projectUrl.hostname !== 'localhost') return false
    projectUrl.pathname = `${projectUrl.pathname.replace(/\/$/, '')}/rest/v1/`
    projectUrl.search = ''
    projectUrl.hash = ''

    const response = await fetch(projectUrl, {
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
      },
    })
    return response.ok
  } catch {
    return false
  }
}

export async function verifySupabaseAccessToken(env: SupabaseCredentials, accessToken: string, existingStaff?: string[]): Promise<boolean> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY || !accessToken) return false

  try {
    const url = new URL('/auth/v1/user', env.SUPABASE_URL)
    const response = await fetch(url, {
      headers: {
        apikey: env.SUPABASE_SECRET_KEY,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    })
    if (!response.ok || !existingStaff) return response.ok
    const user = await response.json<{ id: string; app_metadata?: { staff?: boolean } }>()
    if (user.app_metadata?.staff !== undefined) return user.app_metadata.staff === true
    if (!user.id) return false
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.id))
    const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
    return existingStaff.includes(hash)
  } catch {
    return false
  }
}
