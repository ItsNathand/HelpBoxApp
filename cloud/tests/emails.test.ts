import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emails, emailSettings } from '../backend/supabase/emails.ts'

test('every account email is complete in each language', () => {
  const settings = emailSettings()
  for (const [name, email] of Object.entries(emails)) {
    const key = email.notification ? name + '_notification' : name
    const html = String(settings[`mailer_templates_${key}_content`])
    for (const text of [email.subject, email.body, email.button, email.note]) {
      for (const value of Object.values(text ?? {})) {
        assert.ok(value.trim(), name)
        assert.ok(html.includes(value), name)
      }
    }
    assert.equal(html.match(/\{\{ if /g)?.length, html.match(/\{\{ end \}\}/g)?.length)
    assert.equal(Boolean(email.button), Boolean(email.href), name)
    // Only emails that act on the account carry its one-time link or code.
    assert.equal(/ConfirmationURL|\.Token/.test(html), !email.notification, name)
  }
  assert.equal(Object.keys(settings).filter(key => key.endsWith('_enabled')).length, 7)
  assert.ok(Object.keys(settings).every(key => key.startsWith('mailer_')))
})
