import { useEffect, useRef, useState } from 'react'

const paths = {
  "Call": "M3 11a9 9 0 0 1 18 0v5a4 4 0 0 1-4 4h-4 M3 11h3q1 0 1 1v4q0 1-1 1H5q-2 0-2-2z M21 11h-3q-1 0-1 1v4q0 1 1 1h2",
  "Staff": "M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20q0-6 7-6t7 6 M16 5q6 3 0 6 M18 14q4 1 4 5",
  "Campaign": "M3 10q0-2 2-2h4l9-5v16l-9-5H5q-2 0-2-2z M9 8v6 M5 14l2 7h3l-2-7 M21 9q2 2 0 4",
  "Availability": "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2",
  "Settings": "M3 7h4m6 0h8M3 17h8m6 0h4 M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M17 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  "Message": "M3 8q0-4 4-4h10q4 0 4 4v6q0 4-4 4H9l-6 3z M8 9h8 M8 13h5",
  "Upload": "M12 15V3m-5 5 5-5 5 5 M4 14v4q0 3 3 3h10q3 0 3-3v-4",
  "Search": "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6",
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
  calls: fr ? 'Répondre aux appels' : 'Answer calls',
  ads: fr ? 'Publicités' : 'Manage ads',
  staff: fr ? 'Personnel' : 'Manage staff',
}
export type Tab = keyof typeof tabs
export function DeskNav({ tab, change, busy, logout }: {
  tab: Tab; change: (tab: Tab) => void; busy: boolean; logout: () => void
}) {
  return <nav className="desk-nav">
    {(['calls','ads','staff'] as const).map(key => <button key={key} aria-current={tab === key ? 'page' : undefined}
      disabled={busy} onClick={() => change(key)}>
      <Glyph name={key === 'calls' ? 'Call' : key === 'ads' ? 'Campaign' : 'Staff'} />{tabs[key]}
    </button>)}
    <button disabled={busy} onClick={logout}><Glyph name="Log out" />{fr ? 'Déconnexion' : 'Log out'}</button>
  </nav>
}

type Item = { id: string; name: string; email?: string; self?: boolean }
type Action = { item: Item; remove?: boolean }
const copy = (en: string, french: string) => fr ? french : en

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
        {staff && !item.id && <label>{copy('Confirmed account email','E-mail du compte confirmé')}<input type="email" name="email" required /></label>}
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

export function Management({ tab, expired }: { tab: 'staff' | 'ads'; expired: () => void }) {
  const staff = tab === 'staff'
  const endpoint = '/manage/' + tab
  const [items, setItems] = useState<Item[]>()
  const [action, edit] = useState<Action>()
  const [query, search] = useState('')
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
      if (response.status === 409 && staff && !action.item.id) return copy('Use a confirmed account without staff access.', 'Utilisez un compte confirmé sans accès au personnel.')
      if (!response.ok) return failure
      edit(undefined)
      if (!action.item.id) search('')
      refresh(n => n + 1)
      return ''
    } catch { return failure }
  }
  const add = staff ? copy('Add staff member','Ajouter un membre') : copy('Upload ad','Importer une publicité')
  const placeholder = staff ? copy('Search by name or email','Rechercher un nom ou un e-mail') : copy('Search ads','Rechercher une publicité')
  const visible = items?.filter(item => [item.name, item.email].some(s => s?.toLowerCase().includes(query.trim().toLowerCase())))
  return <section className="management">
    <div className="manage-title"><h1>{tabs[tab]}</h1>
      <button className="primary" onClick={() => edit({ item: { id: '', name: '' } })}>
        <Glyph name={staff ? 'Add staff' : 'Upload'} />{add}</button></div>
    <div className="manage-tools">
      <h2>{staff ? copy('Current staff','Équipe') : copy('Current ads','Publicités en cours')}
        {items && <span>{visible?.length}</span>}</h2>
      <label><Glyph name="Search" /><input type="search" aria-label={placeholder} placeholder={placeholder}
        value={query} onChange={e => search(e.target.value)} /></label>
    </div>
    {failed ? <div role="alert">{copy('Could not load this list.', 'Chargement impossible.')}
      <button onClick={() => refresh(n => n + 1)}>{copy('Retry','Réessayer')}</button></div>
      : !items ? <p role="status">{copy('Loading…','Chargement…')}</p>
      : !visible?.length ? <div className="manage-empty" role="status">
        <Glyph name={query ? 'Search' : staff ? 'Staff' : 'Campaign'} />
        {query ? copy('No matches','Aucun résultat') : staff ? copy('No staff members','Aucun membre') : copy('No ads in rotation','Aucune publicité en rotation')}
        {query && <button onClick={() => search('')}>{copy('Clear search','Effacer la recherche')}</button>}</div>
      : <ul className={tab}>{visible.map(item => <li key={item.id}>
        {staff ? <span aria-hidden="true">{item.name[0]?.toUpperCase()}</span> : <img alt="" src={item.id} />}
        <strong>{item.name}{item.email && item.name !== item.email && <small>{item.email}</small>}</strong>
        {item.self ? <b>SuperStaff</b> : <div className="manage-actions">
          <button onClick={() => edit({ item })} aria-label={copy('Edit ','Modifier ') + item.name}><Glyph name="Edit" />{copy('Edit','Modifier')}</button>
          <button className="remove" onClick={() => edit({ item, remove: true })} aria-label={copy('Remove ','Retirer ') + item.name}>
            <Glyph name="Remove" />{copy('Remove','Retirer')}</button>
        </div>}
      </li>)}</ul>}
    {action && <Editor action={action} staff={staff} close={() => edit(undefined)} save={save} />}
  </section>
}
