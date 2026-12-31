import Icon from '../../shared/src/Icon.tsx'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { config } from '../../shared/src/config.ts'
import { t } from '../../shared/src/labels.ts'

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

  if (login) return <main className="desk-login">
    <header><button type="button" aria-label={t.backToStaffEntry} onClick={back}><Brand /></button></header>
    {renderLogin(back)}
  </main>

  return <main className="desk-login staff-entry">
    <header><a href="/" aria-label={t.backHome}><Brand /></a></header>
    <section>
      <h1>{t.staffLoginTitle}</h1>
      <div>
        <a className="desk-support" href={import.meta.env.VITE_CLIENT_URL}>
          {t.clientSupport}<Icon name="External link" />
        </a>
        <button type="button" onClick={() => setLogin(true)}>{t.staffLogin}</button>
      </div>
    </section>
  </main>
}
