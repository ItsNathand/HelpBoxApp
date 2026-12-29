import Icon from './Icon.tsx'
import { returnToCallLabel } from './InfoPage.tsx'
import { t } from './labels.ts'
import { withLanguagePrefix } from './language.ts'
import type { SessionController } from './use-session.ts'

export default function BackLink({ controller: { session, navigate } }: { controller: Pick<SessionController, 'session' | 'navigate'> }) {
  return <a href={session ? location.pathname : withLanguagePrefix('/')} onClick={navigate}>
    <Icon name="Back" />{session ? returnToCallLabel : t.returnHome}</a>
}
