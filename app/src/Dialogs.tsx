import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Clock3, Download, Moon, Palette, Sun, Trash2, Upload, X } from 'lucide-react'
import Lotus from './Lotus'
import ColorPicker from './ColorPicker'
import { colors, type Idea, type Pond, type Preferences, type Theme } from './model'

type Close = { close: () => void }
function Dialog({ title, close, children, style = '' }: Close & { title: string; children: ReactNode; style?: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const input = dialog.querySelector<HTMLInputElement>('input[type="text"]')
    input?.focus()
    input?.select()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} className={'dialog '+style} aria-label={title}
    onCancel={e => { if (e.target === e.currentTarget) { e.preventDefault(); close() } }}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div className="dialog-body">
      <div className="dialog-heading"><h2>{title}</h2>
        <button className="icon" aria-label="Close dialog" onClick={close}><X /></button>
      </div>
      {children}
    </div>
  </dialog>
}

type IdeaFormProps = Close & {
  idea?: Idea
  seed: string
  pondId: string
  ponds: Pond[]
  fullBloom: boolean
  stage: number
  submit: (title: string, color: string, pond: string) => void
  remove: () => void
}

export function IdeaForm({ idea, seed, ponds, pondId, submit, close, fullBloom, stage, remove }: IdeaFormProps) {
  const [title, setTitle] = useState(idea?.title ?? '')
  const [color, setColor] = useState<string>(idea?.color.toLowerCase() ?? colors[0][1])
  const [pond, setPond] = useState(pondId)
  const [picking, setPicking] = useState(false)
  const custom = !colors.some(c => c[1] === color)
  return <Dialog close={close} title={idea ? 'Edit idea' : 'Plant an idea'} style="idea-dialog">
    <form onSubmit={e => { e.preventDefault(); if (title.trim()) submit(title.trim(), color, pond) }}>
      <div className="bloom-preview">
        <Lotus seed={seed} color={color} stage={fullBloom ? 4 : stage} />
      </div>
      <label className="field">Idea title
        <input type="text" value={title} maxLength={120} placeholder="What’s on your mind?"
          onChange={e => setTitle(e.target.value)} required />
      </label>
      <fieldset className="field"><legend>Flower color</legend>
        <div className="palette">
          {colors.map(([name, hex]) => <button key={name} type="button" aria-label={name} title={name} aria-pressed={color === hex}
            style={{backgroundColor:hex}} onClick={() => setColor(hex)}>{color === hex && <Check size={18} />}</button>)}
          <button type="button" className="custom-color" aria-label="Custom color" title="Custom color"
            aria-pressed={custom} aria-haspopup="dialog" aria-expanded={picking} onClick={() => setPicking(true)}
            style={custom ? {backgroundColor:color} : undefined}><Palette size={17} /></button>
        </div>
      </fieldset>
      {ponds.length > 1 && <label className="field">Pond
        <select value={pond} onChange={e => setPond(e.target.value)}>{ponds.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select>
      </label>}
      <div className="actions">
        {idea && <button type="button" className="icon danger push-left" title="Delete idea" aria-label="Delete idea" onClick={remove}><Trash2 /></button>}
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button className="primary" disabled={!title.trim()}>{idea ? 'Save changes' : 'Plant idea'}</button>
      </div>
    </form>
    {picking && <ColorPicker color={color} change={setColor} close={() => setPicking(false)} />}
  </Dialog>
}

export function PondForm({ pond, ponds, submit, close, remove }: Close & {
  pond?: Pond; ponds: Pond[]; submit: (name: string) => void; remove: () => void
}) {
  const [name, setName] = useState(pond?.name ?? '')
  const duplicate = ponds.some(p => p.id !== pond?.id && p.name.toLowerCase() === name.trim().toLowerCase())
  return <Dialog close={close} title={pond ? 'Edit pond' : 'New pond'}>
    <form onSubmit={e => { e.preventDefault(); if (name.trim() && !duplicate) submit(name.trim()) }}>
      <label className="field">Pond name
        <input type="text" placeholder="Name your pond" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
      </label>
      {duplicate && <p role="alert" className="error">A pond with this name already exists.</p>}
      <div className="actions">
        {pond && ponds.length > 1 && <button type="button" className="icon danger push-left" aria-label="Delete pond" title="Delete pond" onClick={remove}><Trash2 /></button>}
        <button type="button" className="secondary" onClick={close}>Cancel</button>
        <button className="primary" disabled={!name.trim() || duplicate}>{pond ? 'Save changes' : 'Create pond'}</button>
      </div>
    </form>
  </Dialog>
}

export function Confirm({ title, message, close, confirm, action }: Close & {
  title: string; message: string; confirm: () => void; action: string
}) {
  return <Dialog title={title} close={close}>
    <p className="confirm-copy">{message}</p>
    <div className="actions">
      <button className="secondary" onClick={close}>Cancel</button>
      <button className="primary" onClick={confirm}>{action}</button>
    </div>
  </Dialog>
}

function Toggle({ label, note, checked, toggle }: { label: string; note: string; checked: boolean; toggle: () => void }) {
  return <button className="setting-row" role="switch" aria-label={label} aria-checked={checked} onClick={toggle}>
    <span>{label}<small>{note}</small></span><span className="switch" />
  </button>
}
const themes = [['auto','Time of day',Clock3], ['light','Light',Sun], ['dark','Dark',Moon]] as const

export function Settings({ prefs, setPrefs, close, save, restore }: Close & {
  prefs: Preferences; setPrefs: (update: Partial<Preferences>) => void; save: () => Promise<boolean>; restore: (data: string) => void
}) {
  const [message,setMessage] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  function selectTheme(theme: Theme) { setPrefs({ theme }) }
  return <Dialog title="Settings" close={close} style="settings-dialog">
    <div className="field">
      Appearance
      <div className="theme-options">
        {themes.map(([theme,label,Icon]) =>
          <button key={theme} onClick={() => selectTheme(theme)} aria-pressed={theme === prefs.theme}><Icon size={17} /> {label}</button>)}
      </div>
      <small>{prefs.theme === 'auto' ? 'Follows your local clock through dawn, day, noon, dusk, and night.' :
        prefs.theme === 'light' ? 'Keep the pond in daylight all day.' : 'Keep the pond in moonlight all day.'}</small>
    </div>
    <Toggle label="Show all flowers in full bloom" note="Your ideas keep their natural growth underneath." checked={prefs.fullBloom} toggle={() => setPrefs({ fullBloom: !prefs.fullBloom })} />
    <Toggle label="Pond animation" note="Swimming koi, drifting petals, and wind." checked={prefs.motion} toggle={() => setPrefs({ motion: !prefs.motion })} />
    <div className="backup-field">
      <span>Local storage</span>
      <small>Your ponds save automatically on this device. Restoring a backup adds copies alongside your current ponds.</small>
      <div className="backup-actions">
        <button className="secondary" onClick={async () => {
          try { setMessage(await save() ? 'Backup saved.' : '') }
          catch { setMessage('Could not save your backup. Try another location.') }
        }}><Download size={16} />Back up all ponds</button>
        <button className="secondary" onClick={() => picker.current?.click()}><Upload size={16} />Restore</button>
        <input type="file" accept=".json" aria-label="Restore backup" hidden ref={picker}
          onChange={async e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try { restore(await file.text()) }
            catch { setMessage('That file could not be read as a Thoughts in Bloom backup.') }
          }} />
      </div>
      {message && <small role="status">{message}</small>}
    </div>
  </Dialog>
}
