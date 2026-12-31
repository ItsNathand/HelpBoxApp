import Icon from '../../shared/src/Icon.tsx'
import { returnToCallLabel } from './InfoPage.tsx'
import { t } from '../../shared/src/labels.ts'
import { withLanguagePrefix } from '../../shared/src/language.ts'
import type { SessionController } from '../../shared/src/use-session.ts'

export default function BackLink({ controller: { session, navigate } }: { controller: Pick<SessionController, 'session' | 'navigate'> }) {
  return <a href={session ? location.pathname : withLanguagePrefix('/')} onClick={navigate}>
    <Icon name="Back" />{session ? returnToCallLabel : t.returnHome}</a>
}
