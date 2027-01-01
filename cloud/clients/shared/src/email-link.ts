export type EmailLink = { token: string } | { expired: true }

// The link in an account email puts its result in the address after #, which only the browser sees.
export function readEmailLink(hash: string): EmailLink | undefined {
  const values = new URLSearchParams(hash.replace(/^#/, ''))
  const token = values.get('access_token')
  if (token && ['invite', 'recovery'].includes(values.get('type') || '')) return { token }
  if (values.has('error_code') && values.has('error')) return { expired: true }
}
