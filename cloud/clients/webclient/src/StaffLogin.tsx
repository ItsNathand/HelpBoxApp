import Icon from './Icon.tsx'
import { config } from './config.ts'
import type { ReactNode } from 'react'
import { t } from './labels.ts'

export default function StaffLogin({ children, onBack }: {
  children: ReactNode
  onBack: () => void
}) {
  return <section className="desk-login-card" aria-labelledby="staff-auth-title">
    <h1 id="staff-auth-title">{config.demoStaff ? t.staffLoginTitle : t.staffLogin}</h1>
    {!config.demoStaff && <p>{t.staffLoginIntro}</p>}
    {children}
    <button className="desk-back" type="button" onClick={onBack}>
      {config.demoStaff
        ? <><Icon name="Back" /> {navigator.language.startsWith('en') ? 'Back' : t.backToStaffEntry}</>
        : <>{t.backToStaffEntry} <Icon name="External link" /></>}
    </button>
  </section>
}
