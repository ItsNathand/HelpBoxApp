import Icon from './Icon.tsx'
import type { ReactNode } from 'react'
import { locale, t } from './labels.ts'

export default function StaffLogin({ children, onBack }: {
  children: ReactNode
  onBack: () => void
}) {
  return <section className="desk-login-card" aria-labelledby="staff-auth-title">
    <h1 id="staff-auth-title">{t.staffLoginTitle}</h1>
    {children}
    <button className="desk-back" type="button" onClick={onBack}>
      <Icon name="Back" /> {locale === 'en' ? 'Back' : t.backToStaffEntry}
    </button>
  </section>
}
