import { useState } from 'react'
import Icon from '../../shared/src/Icon.tsx'
import type { IconName } from '../../shared/src/Icon.tsx'
import { accessibility, readScreen, saveAccessibility, stopReading } from '../../shared/src/accessibility.ts'
import type { AccessibilitySettings } from '../../shared/src/accessibility.ts'
import { t } from '../../shared/src/labels.ts'
import { refined } from '../../shared/src/refined-copy.ts'
import BackLink from './BackLink.tsx'
import type { SessionController } from '../../shared/src/use-session.ts'

const sizes = ['small', 'medium', 'large'] as const

function Setting({ icon, copy: [title, note], on, onChange }: { icon: IconName; copy: string[]; on: boolean; onChange?: () => void }) {
  return <section className="setting">
    <Icon name={icon} />
    <span><h2>{title}</h2><p>{note}</p></span>
    <button type="button" role="switch" aria-checked={on} aria-label={title} disabled={!onChange} onClick={onChange}>
      <span>{on ? refined.on : refined.off}</span><i aria-hidden="true" />
    </button>
  </section>
}

export default function AccessibilityPage({ controller }: { controller: SessionController }) {
  const [settings, setSettings] = useState(accessibility)
  const change = (value: Partial<AccessibilitySettings>) => setSettings(saveAccessibility(value))
  return <article className="demo-about accessibility-page">
    <BackLink controller={controller} />
    <h1>{refined.accessibility}</h1>
    <section className="text-size" role="radiogroup" aria-label={refined.textSize}>
      <h2>{refined.textSize}</h2><output>{refined[settings.textSize]}</output>
      <div>{sizes.map(size => <button type="button" role="radio" key={size} aria-label={refined[size]}
        aria-checked={settings.textSize === size} onClick={() => change({ textSize: size })}>A</button>)}</div>
    </section>
    {/* Captions need a speech-to-text service, so they cannot be turned on yet. */}
    <Setting icon="Captions" copy={refined.captions} on={false} />
    <Setting icon="High contrast" copy={refined.contrast} on={settings.contrast} onChange={() => change({ contrast: !settings.contrast })} />
    <Setting icon="Read aloud" copy={refined.readAloud} on={settings.readAloud} onChange={() => {
      change({ readAloud: !settings.readAloud })
      if (accessibility().readAloud) readScreen()
      else stopReading()
    }} />
    <Setting icon="Less motion" copy={refined.lessMotion} on={settings.lessMotion} onChange={() => change({ lessMotion: !settings.lessMotion })} />
    <button type="button" className="accessibility-close" onClick={controller.closePage}>{t.close}</button>
  </article>
}
