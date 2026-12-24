import Icon from './Icon.tsx'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { config } from './config.ts'
import { t } from './labels.ts'

export function Brand() {
  return <span className="brand-lockup staff-entry-brand">
    {config.showBrandName && <>
      <span className="brand">{config.brand}</span>
      <span className="brand-divider" aria-hidden="true" />
    </>}
    {config.logo && <>
      <img className="integration-logo" src={config.logo.src} alt={config.logo.alt} />
      <span className="brand-divider" aria-hidden="true" />
    </>}
    <img className="helpbox-logo" src="/assets/helpbox-logo.png" alt="HelpBox" />
  </span>
}

export default function StaffEntry({ renderLogin }: {
  renderLogin: (onBack: () => void) => ReactNode
}) {
  const [login, setLogin] = useState(false)
  const back = () => setLogin(false)

  if (login) return <main data-demo={config.demoStaff} className="desk-login">
    <header><button type="button" aria-label={t.backToStaffEntry} onClick={back}><Brand /></button></header>
    {renderLogin(back)}
  </main>

  return <main data-demo={config.demoStaff} className="desk-login staff-entry">
    <header><a href="/" aria-label={t.backHome}><Brand /></a></header>
    <section>
      <div>
        <h1>{config.demoStaff ? t.staffLoginTitle : t.staffEntryTitle}</h1>
        {!config.demoStaff && <p>{t.staffEntryIntro}</p>}
      </div>
      <div>
        {!config.demoStaff && <button type="button" onClick={() => setLogin(true)}>{t.staffLogin}</button>}
        <a className="desk-support" href={import.meta.env.VITE_CLIENT_URL}>
          {t.clientSupport}<Icon name="External link" />
        </a>
        {config.demoStaff && <button type="button" onClick={() => setLogin(true)}>{t.staffLogin}</button>}
      </div>
    </section>
  </main>
}
