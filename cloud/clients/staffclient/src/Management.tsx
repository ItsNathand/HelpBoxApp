import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

const paths = {
  "Call": "M3 11a9 9 0 0 1 18 0v5a4 4 0 0 1-4 4h-4 M3 11h3q1 0 1 1v4q0 1-1 1H5q-2 0-2-2z M21 11h-3q-1 0-1 1v4q0 1 1 1h2",
  "Staff": "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20q0-6 7-6t7 6 M16 5q6 3 0 6 M18 14q4 1 4 5",
  "Campaign": "M3 10q0-2 2-2h4l9-5v16l-9-5H5q-2 0-2-2z M9 8v6 M5 14l2 7h3l-2-7 M21 9q2 2 0 4",
  "Availability": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2",
  "Settings": "M3 7h4m6 0h8M3 17h8m6 0h4 M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M17 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  "Message": "M3 8q0-4 4-4h10q4 0 4 4v6q0 4-4 4H9l-6 3z M8 9h8 M8 13h5",
  "Upload": "M12 15V3m-5 5 5-5 5 5 M4 14v4q0 3 3 3h10q3 0 3-3v-4",
  "Edit": "M4 16 16 4q2-2 4 0t0 4L8 20l-5 1z M14 6l4 4 M13 21h8",
  "Remove": "M3 6h18 M9 6V3h6v3 M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13 M10 10v7m4-7v7",
  "Add staff": "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20q0-6 7-6t7 6 M19 7v6m-3-3h6",
  "Log out": "M11 3H6q-3 0-3 3v12q0 3 3 3h5 M10 12h11m-5-5 5 5-5 5"
}
type IconName = keyof typeof paths
export function Glyph({ name }: { name: IconName }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}

const fr = navigator.language.startsWith('fr')
const tabs = {
  calls: fr ? 'Répondre aux appels' : 'Answer Calls',
  ads: fr ? 'Publicités' : 'Manage Ads',
  staff: fr ? 'Personnel' : 'Manage Staff',
}
export type Tab = keyof typeof tabs
export function DeskNav({ tab, change, busy }: {
  tab: Tab; change: (tab: Tab) => void; busy: boolean
}) {
  const nav = useRef<HTMLElement>(null)
  const pill = useRef<HTMLElement>(null)
  const shown = useRef(tab)
  // One raised pill moves between the tabs, so it must match the selected one.
  const place = useCallback((slide: boolean) => {
    const selected = nav.current?.querySelector('[aria-current]')
    if (!nav.current || !pill.current || !selected) return
    const from = nav.current.getBoundingClientRect()
    const to = selected.getBoundingClientRect()
    pill.current.toggleAttribute('data-slide', slide)
    Object.assign(pill.current.style, {
      width: to.width + 'px', height: to.height + 'px',
      transform: `translate(${to.left - from.left}px, ${to.top - from.top}px)`,
    })
  }, [])
  useLayoutEffect(() => {
    // Follow the layout without animating when the window or font changes.
    place(false)
    const observer = new ResizeObserver(() => place(false))
    nav.current!.querySelectorAll('button').forEach(button => observer.observe(button))
    observer.observe(nav.current!)
    return () => observer.disconnect()
  }, [place])
  useLayoutEffect(() => {
    if (shown.current === tab) return
    shown.current = tab
    place(true)
  }, [tab, place])
  return <nav className="desk-nav" ref={nav}>
    <i ref={pill} aria-hidden="true" />
    {(['calls','ads','staff'] as const).map(key => <button key={key} aria-current={tab === key ? 'page' : undefined}
      disabled={busy} onClick={() => change(key)}>
      <Glyph name={key === 'calls' ? 'Call' : key === 'ads' ? 'Campaign' : 'Staff'} />{tabs[key]}
    </button>)}
  </nav>
}

type Item = { id: string; name: string; email?: string; self?: boolean; pending?: boolean }
type Action = { item: Item; remove?: boolean }
const copy = (en: string, french: string) => fr ? french : en
const languages = { en: 'English', fr: 'Français', de: 'Deutsch', es: 'Español' }
const ownLanguage = Object.keys(languages).find(l => navigator.language.startsWith(l)) || 'en'

function Editor({ action, staff, close, save }: {
  action: Action
  staff: boolean
  close: () => void
  save: (data: FormData) => Promise<string>
}) {
  const { item, remove } = action
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [problem, report] = useState('')
  const [preview, show] = useState(item.id)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => () => { if (preview.startsWith('blob:')) URL.revokeObjectURL(preview) }, [preview])
  const title = remove
    ? staff ? copy('Remove staff access?', 'Retirer l’accès ?') : copy('Remove this ad?', 'Retirer cette publicité ?')
    : staff ? item.id ? copy('Edit staff member', 'Modifier le membre') : copy('Add staff member', 'Ajouter un membre')
      : item.id ? copy('Edit ad', 'Modifier la publicité') : copy('Upload ad', 'Importer une publicité')
  return <dialog className="manager-dialog" ref={dialog} aria-labelledby="editor-title"
    onCancel={e => { e.preventDefault(); if (!busy) close() }}>
    <form onSubmit={async e => {
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      const file = data.get('file')
      if (file instanceof File && file.size > 5242880) return report(copy('Choose an image under 5 MB.', 'Choisissez une image de moins de 5 Mo.'))
      setBusy(true)
      report(await save(data))
      setBusy(false)
    }}>
      <h2 id="editor-title">{title}</h2>
      {remove ? <p><strong>{item.name}</strong> {staff
        ? copy('will lose access to the staff desk. Their account and call history will be kept.', 'perdra l’accès au tableau de bord. Son compte et son historique seront conservés.')
        : copy('will no longer appear while callers wait.', 'ne sera plus visible pendant l’attente.')}</p> : <>
        {staff && item.id && <p>{item.email}</p>}
        <label>{staff ? copy('Display name','Nom affiché') : copy('Ad description','Description de la publicité')}
          <input required name="name" pattern=".*\S.*" maxLength={staff ? 80 : 100} defaultValue={item.name} /></label>
        {staff && !item.id && <>
          <label>{copy('Email address','Adresse e-mail')}
            <input type="email" name="email" autoComplete="off" autoCapitalize="none" maxLength={254} required /></label>
          <label>{copy('Password (optional)','Mot de passe (facultatif)')}
            <input type="text" name="password" autoComplete="off" autoCapitalize="none" spellCheck={false} minLength={8} maxLength={72} />
            <small>{copy('Leave empty to send an invitation by email. The new member then chooses their own password.',
              'Laissez vide pour envoyer une invitation par e-mail. Le nouveau membre choisira son mot de passe.')}</small></label>
          <label>{copy('Invitation language','Langue de l’invitation')}
            <select name="language" defaultValue={ownLanguage}>
              {Object.entries(languages).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select></label>
        </>}
        {!staff && <label>{copy('Image','Image')}
          {preview && <img alt={copy('Ad preview','Aperçu de la publicité')} src={preview} />}
          <input type="file" name="file" accept="image/png,image/jpeg,image/webp" required={!item.id}
            onChange={e => {
              const file = e.target.files?.[0]
              show(file && file.size <= 5242880 ? URL.createObjectURL(file) : item.id)
              report('')
            }} />
          <small>PNG, JPEG, WebP · {copy('Up to 5 MB', '5 Mo maximum')}</small></label>}
      </>}
      {problem && <p role="alert">{problem}</p>}
      <div className="manage-actions">
        <button type="button" disabled={busy} onClick={close}>{copy('Cancel','Annuler')}</button>
        <button type="submit" className={remove ? 'danger' : 'primary'} disabled={busy}>
          {busy ? copy('Saving…','Enregistrement…') : remove ? copy('Remove','Retirer') : copy('Save','Enregistrer')}</button>
      </div>
    </form>
  </dialog>
}

const refusals: Record<string, string> = {
  'too-many-devices': copy('Looks like more than two devices are connected. Please log out from at least one device.', 'Plus de deux appareils semblent connectés. Déconnectez au moins un appareil.'),
  'email-not-set-up': copy('Supabase is not set up to email this address yet. Set up an email service in Supabase, or enter a password instead.', 'Supabase ne peut pas encore écrire à cette adresse. Configurez un service d’e-mail dans Supabase ou saisissez un mot de passe.'),
  'email-limit': copy('Too many emails were sent. Try again later, or enter a password instead.', 'Trop d’e-mails envoyés. Réessayez plus tard ou saisissez un mot de passe.'),
  'email-failed': copy('The invitation could not be sent. Try again, or enter a password instead.', 'L’invitation n’a pas pu être envoyée. Réessayez ou saisissez un mot de passe.'),
  'account-exists': copy('This email already has an account. Leave the password empty to give it staff access.', 'Cet e-mail a déjà un compte. Laissez le mot de passe vide pour lui donner accès.'),
  'already-staff': copy('This person is already a staff member.', 'Cette personne fait déjà partie du personnel.'),
  'unconfirmed': copy('This email has an unconfirmed account. Confirm or delete it in Supabase first.', 'Cet e-mail a un compte non confirmé. Confirmez-le ou supprimez-le d’abord dans Supabase.'),
  'weak-password': copy('Choose a stronger password of 8 to 72 characters.', 'Choisissez un mot de passe plus sûr, de 8 à 72 caractères.'),
  'invalid-email': copy('Enter a valid email address.', 'Saisissez une adresse e-mail valide.'),
}

const tooMany = copy('Looks like more than two devices are connected', 'Plus de deux appareils semblent connectés')
const logOutOne = copy('Please log out from at least one device.', 'Déconnectez au moins un appareil.')

type Props = { tab: 'staff' | 'ads'; expired: () => void }
// The server refuses these pages too. Leaving the blocked state loads a fresh list.
export function Management({ blocked, ...props }: Props & { blocked: boolean }) {
  if (!blocked) return <ManagementList {...props} />
  return <section className="management">
    <div className="manage-title"><h1>{tabs[props.tab]}</h1></div>
    <div className="desk-away" data-superstaff role="status"><Glyph name="Staff" />
      <h3>{tooMany}</h3><p>{logOutOne}</p></div>
  </section>
}

function ManagementList({ tab, expired }: Props) {
  const staff = tab === 'staff'
  const endpoint = '/manage/' + tab
  const [items, setItems] = useState<Item[]>()
  const [action, edit] = useState<Action>()
  const [failed, setFailed] = useState(false)
  const [revision, refresh] = useState(0)
  const failure = copy('Could not save changes. Please try again.', 'Enregistrement impossible. Réessayez.')
  useEffect(() => {
    const controller = new AbortController()
    setFailed(false)
    async function load() {
      const r = await fetch(endpoint, { signal: controller.signal })
      if (r.status === 401 || r.status === 403) return expired()
      if (!r.ok) throw Error()
      setItems(await r.json())
    }
    void load().catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [endpoint, expired, revision])
  async function save(form: FormData) {
    if (!action) return failure
    form.set('id', action.item.id)
    if (action.remove) form.set('remove', '1')
    try {
      const response = await fetch(endpoint, { method: 'POST', ...(staff ? {
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(form)),
      } : { body: form }) })
      if (response.status === 401 || response.status === 403) { expired(); return failure }
      if (!response.ok) {
        const { error } = await response.json().catch(() => ({}))
        return refusals[error] || failure
      }
      edit(undefined)
      refresh(n => n + 1)
      return ''
    } catch { return failure }
  }
  const add = staff ? copy('Add staff member','Ajouter un membre') : copy('Upload ad','Importer une publicité')
  return <section className="management">
    <div className="manage-title"><h1>{tabs[tab]}</h1>
      <button className="primary" onClick={() => edit({ item: { id: '', name: '' } })}>
        <Glyph name={staff ? 'Add staff' : 'Upload'} />{add}</button></div>
    {failed ? <div role="alert">{copy('Could not load this list.', 'Chargement impossible.')}
      <button onClick={() => refresh(n => n + 1)}>{copy('Retry','Réessayer')}</button></div>
      : !items ? <p role="status">{copy('Loading…','Chargement…')}</p>
      : !items.length ? <div className="manage-empty" role="status">
        <Glyph name={staff ? 'Staff' : 'Campaign'} />
        {staff ? copy('No staff members','Aucun membre') : copy('No ads in rotation','Aucune publicité en rotation')}</div>
      : <ul className={tab} aria-label={staff ? copy('Current staff','Équipe') : copy('Current ads','Publicités en cours')}>{items.map(item => <li key={item.id}>
        {staff ? <span aria-hidden="true">{item.name[0]?.toUpperCase()}</span> : <img alt="" src={item.id} />}
        <div className="manage-name"><strong>{item.name}</strong>
          {staff && item.email !== item.name && <small>{item.email}</small>}
          {item.pending && <small>{copy('Invitation not accepted yet','Invitation pas encore acceptée')}</small>}</div>
        {item.self ? <b>SuperStaff</b> : <div className="manage-actions">
          <button onClick={() => edit({ item })} aria-label={copy('Edit ','Modifier ') + item.name}><Glyph name="Edit" />{copy('Edit','Modifier')}</button>
          <button className="remove" onClick={() => edit({ item, remove: true })} aria-label={copy('Remove ','Retirer ') + item.name}>
            <Glyph name="Remove" />{copy('Remove','Retirer')}</button>
        </div>}
      </li>)}</ul>}
    {action && <Editor action={action} staff={staff} close={() => edit(undefined)} save={save} />}
  </section>
}
