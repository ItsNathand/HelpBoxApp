import type { ReactNode } from 'react'
import { t } from './labels.ts'

export default function StaffLogin({ children, onBack }: {
  children: ReactNode
  onBack: () => void
}) {
  return <section className="desk-login-card" aria-labelledby="staff-auth-title">
    <h1 id="staff-auth-title">{t.staffLogin}</h1>
    <p>{t.staffLoginIntro}</p>
    {children}
    <button className="desk-back" type="button" onClick={onBack}>
      {t.backToStaffEntry} <span aria-hidden="true">↗</span>
    </button>
  </section>
}
