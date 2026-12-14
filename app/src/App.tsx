import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Copy, List, Maximize2, Minimize2, Minus, PenLine, Plus, Search, Settings as Gear, Square, Trash2, Waves, X } from 'lucide-react'
import { Confirm, IdeaForm, PondForm, Settings } from './Dialogs'
import PondView from './PondView'
import IdeaList from './IdeaList'
import Whiteboard from './Whiteboard'
import { getGrowth } from './boardModel'
import { nextPosition, pageSize, phaseAt, restoreGarden, validGarden, type Garden, type Idea, type Position, type Preferences } from './model'
import { backup, flush, queueSave } from './persistence'
import { makePondClock } from './pondClock'

type Modal = 'plant' | 'edit' | 'new-pond' | 'edit-pond' | 'settings' | 'remove-pond' | 'remove-idea' | 'restore'
const stages = ['Bud', 'Opening', 'Half bloom', 'Blossoming', 'Full bloom']
export default function App({ initial }: { initial: Garden }) {
  const [garden, setGarden] = useState(initial)
  const [clock] = useState(() => makePondClock(initial.prefs.motion))
  const { prefs, active, ponds } = garden
  const pond = ponds.find(p => p.id === active)!
  const ideas = garden.ideas.filter(i => i.pond === active)
  const [selection, select] = useState<string | null>(null)
  const idea = ideas.find(i => i.id === selection)
  const [isList, setList] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [menu, setMenu] = useState(false)
  const switcher = useRef<HTMLDivElement>(null)
  const [modal, setModal] = useState<Modal | null>(null)
  const [plantId, setPlantId] = useState('')
  const [hour, setHour] = useState(() => new Date().getHours())
  const [max, setMax] = useState(false)
  const [full, setFull] = useState(false)
  const [p, setPage] = useState(0)
  const page = Math.min(p, Math.max(0, Math.ceil(ideas.length / pageSize)-1))
  const phase = phaseAt(prefs.theme,hour)
  const [status,setStatus] = useState<'saving'|'saved'|'error'>('saved')
  const [imported, setImport] = useState<Garden | null>(null)

  useLayoutEffect(() => queueSave(garden, setStatus), [garden])
  useLayoutEffect(() => clock.setRunning(prefs.motion), [clock, prefs.motion])
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()),15000)
    const handleFull = () => setFull(!!document.fullscreenElement)
    const unsubscribe = window.desktop?.onWindow((maximized, fullscreen) => { setMax(maximized); setFull(fullscreen) })
    document.addEventListener('fullscreenchange', handleFull)
    return () => {
      clearInterval(timer)
      unsubscribe?.()
      document.removeEventListener('fullscreenchange', handleFull)
    }
  }, [])
  function updatePrefs(update: Partial<Preferences>) {
    setGarden(g => ({...g, prefs: {...g.prefs,...update}}))
  }
  function updateIdea(id: string, update: Partial<Idea>) {
    setGarden(g => ({...g, ideas:g.ideas.map(i => i.id === id ? {...i, ...update} : i)}))
  }
  function moveFlowers(positions: Map<string, Position>) {
    setGarden(g => ({...g, ideas:g.ideas.map(idea => {
      const pos = positions.get(idea.id)
      return pos ? {...idea, x:pos.x, y:pos.y} : idea
    })}))
  }
  function showDialog(value: Modal | null) {
    setMenu(false)
    setModal(value)
  }
  function closeDialog() {
    showDialog(null)
    setImport(null)
  }
  function openBoard(id: string | null) {
    select(id)
    setExpanded(false)
    if (id) setPage(Math.max(0, Math.floor(ideas.findIndex(i => i.id === id) / pageSize)))
  }
  function switchPond(id: string) {
    setGarden(g => ({ ...g, active:id }))
    openBoard(null)
    setMenu(false)
    setPage(0)
    setList(false)
  }
  function plant() {
    setPlantId(crypto.randomUUID())
    showDialog('plant')
  }
  function search() {
    setMenu(false)
    setList(true)
    setExpanded(false)
    requestAnimationFrame(() => (document.getElementById('find') as HTMLInputElement | null)?.select())
  }
  function toggleFull() {
    if (window.desktop) window.desktop.control('fullscreen')
    else if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen()
  }
  useEffect(() => {
    function pointer(e: PointerEvent) {
      if (!switcher.current?.contains(e.target as Node)) setMenu(false)
    }
    function key(e: KeyboardEvent) {
      if (e.defaultPrevented || modal) return
      if (e.key === 'Escape') {
        if (menu) setMenu(false)
        else if (expanded) setExpanded(false)
        else if (idea) openBoard(null)
        else if (isList) setList(false)
        else if (full) toggleFull()
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); plant() }
      if (e.ctrlKey && ['f','k'].includes(e.key.toLowerCase())) { e.preventDefault(); search() }
      if (e.ctrlKey && e.key === ',') { e.preventDefault(); showDialog('settings') }
      if (e.key === 'F11') { e.preventDefault(); toggleFull() }
    }
    document.addEventListener('pointerdown',pointer)
    document.addEventListener('keydown',key)
    return () => {
      document.removeEventListener('pointerdown',pointer)
      document.removeEventListener('keydown',key)
    }
  })
  function saveIdea(title: string, color: string, target: string) {
    const details = {title, color, pond:target, updated:Date.now()}
    if (modal === 'edit' && idea && target === active) updateIdea(idea.id,details)
    else {
      const dest = garden.ideas.filter(i => i.pond === target)
      const moving = modal === 'edit' && idea
      const next = { ...details, id: moving ? idea.id : plantId, items: moving ? idea.items : [], ...nextPosition(dest) }
      setGarden(g => ({...g, active:target, ideas: [...g.ideas.filter(i => i.id !== next.id),next]}))
      setList(false)
      select(next.id)
      setPage(Math.floor(dest.length/pageSize))
      setExpanded(false)
    }
    closeDialog()
  }
  function savePond(name: string) {
    if (modal === 'edit-pond') setGarden(g => ({...g,ponds:g.ponds.map(p => p.id === active ? {...p,name} : p)}))
    else {
      const id = crypto.randomUUID()
      setGarden(g => ({...g,ponds:[...g.ponds,{id,name}]}))
      switchPond(id)
    }
    closeDialog()
  }
  const stage = idea ? getGrowth(idea.items) : 0
  const open = !!(expanded && idea)
  return <main className="app" data-phase={phase} data-motion={prefs.motion}>
    <header className="topbar">
      <div className="brand">
        <img src="./seal.svg" alt="" draggable={false} />
        <span>Thoughts in Bloom</span>
      </div>
      <div className="divider" />
      <div className="pond-switch" ref={switcher}>
        <button className="pond-select" aria-label={'Switch pond, '+pond.name} aria-expanded={menu} onClick={() => setMenu(!menu)}>
          <span>{pond.name}</span><ChevronDown size={17} /></button>
        {menu && <div className="pond-menu">
          <div className="menu-title">Your ponds</div>
          <div className="pond-names">{ponds.map(p => <button key={p.id} aria-pressed={p.id === active} onClick={() => switchPond(p.id)}>
            <Waves size={18} /><span>{p.name}</span>{p.id === active && <Check size={16} />}</button>)}</div>
          <div className="menu-rule" />
          <button onClick={() => showDialog('edit-pond')}><PenLine size={16} />Edit current pond</button>
          <button onClick={() => showDialog('new-pond')}><Plus size={18} />New pond</button>
        </div>}
      </div>
      <nav className="tabs" aria-label="View">
        <button aria-pressed={!isList} onClick={() => { setList(false); openBoard(null) }}><Waves size={18} />Pond</button>
        <button aria-pressed={isList} onClick={() => { setList(true); openBoard(null) }}><List size={18} />List</button>
      </nav>
      <div className="utilities">
        <button className="icon" title="Search ideas (Ctrl+F)" aria-label="Search ideas" onClick={search}><Search /></button>
        <button className="icon" aria-label="Settings" title="Settings (Ctrl+,)" onClick={() => showDialog('settings')}><Gear /></button>
        {idea && <button className="icon delete-idea" aria-label="Delete selected idea" title={'Delete “'+idea.title+'”'}
          onClick={() => showDialog('remove-idea')}><Trash2 /></button>}
      </div>
      {window.desktop && !full && <div className="window-buttons">
        <button title="Minimize" aria-label="Minimize" onClick={() => window.desktop!.control('minimize')}><Minus /></button>
        <button title={max ? 'Restore window' : 'Maximize'} aria-label={max ? 'Restore window' : 'Maximize'} onClick={() => window.desktop!.control('maximize')}>{max ? <Copy /> : <Square />}</button>
        <button title="Close" aria-label="Close app" onClick={() => window.desktop!.control('close')}><X /></button>
      </div>}
    </header>
    <div className={'workspace'+(open ? ' expanded' : '')}>
      {!open && (isList ?
        <IdeaList key={active} ideas={ideas} name={pond.name} selected={selection} open={openBoard} plant={plant} full={prefs.fullBloom} /> :
        <PondView clock={clock} ideas={ideas} selected={selection} open={openBoard} move={moveFlowers} prefs={prefs}
          phase={phase} plant={plant} page={page} setPage={page => {setPage(page); openBoard(null)}}
          settings={() => showDialog('settings')} pause={() => updatePrefs({motion:!prefs.motion})} fullscreen={full} expand={toggleFull} />)}
      {idea && <aside key={idea.id} className="panel" aria-label="Idea board">
        <div className="panel-head">
          <button className="edit-title" onClick={() => showDialog('edit')} title="Edit title, color, or pond">
            <span className="color-dot" style={{background:idea.color}} />
            <span>{idea.title}</span>
            <PenLine size={15} />
          </button>
          <button className="icon" aria-label={open ? 'Collapse board' : 'Expand board'} title={open ? 'Collapse board' : 'Expand board'} onClick={() => setExpanded(!expanded)}>
            {open ? <Minimize2 /> : <Maximize2 />}
          </button>
          <button className="icon" title="Close board" aria-label="Close board" onClick={() => openBoard(null)}><X /></button>
        </div>
        <div className="panel-sub"><span className="growth" aria-hidden="true">{stages.map((s,index) => <i key={s} data-lit={prefs.fullBloom || stage >= index} />)}</span>
          {stages[prefs.fullBloom ? 4 : stage]}<span className="save-state">{status === 'error' ? 'Not saved' : status === 'saved' ? 'Saved locally' : 'Saving…'}</span>
        </div>
        <Whiteboard ideaId={idea.id} items={idea.items} onChange={items => updateIdea(idea.id, { items, updated:Date.now() })} />
      </aside>}
    </div>
    {status === 'error' && <div className="save-error" role="alert">Changes couldn’t be saved.
      <button onClick={flush}>Retry</button><button onClick={() => showDialog('settings')}>Back up</button></div>}
    {(modal === 'plant' || modal === 'edit') && <IdeaForm close={closeDialog} fullBloom={prefs.fullBloom} seed={modal === 'edit' && idea ? idea.id : plantId}
      idea={modal === 'edit' ? idea : undefined} stage={modal === 'edit' ? stage : 0} pondId={active} ponds={ponds} submit={saveIdea} remove={() => showDialog('remove-idea')} />}
    {(modal === 'new-pond' || modal === 'edit-pond') && <PondForm close={closeDialog} ponds={ponds} pond={modal === 'edit-pond' ? pond : undefined}
      submit={savePond} remove={() => showDialog('remove-pond')} />}
    {modal === 'remove-idea' && idea && <Confirm title="Delete idea?" message={'“'+idea.title+'” and everything on its board will be permanently deleted.'}
      close={closeDialog} action="Delete idea" confirm={() => {
        setGarden(g => ({...g,ideas:g.ideas.filter(i => i.id !== idea.id)}))
        openBoard(null)
        closeDialog()
      }} />}
    {modal === 'remove-pond' && <Confirm title="Delete pond?" message={'“'+pond.name+'” and all its ideas ('+ideas.length+') will be permanently deleted.'}
      close={closeDialog} action="Delete pond" confirm={() => {
        switchPond(ponds.find(p => p.id !== active)!.id)
        setGarden(g => ({...g,ponds:g.ponds.filter(p => p.id !== active),ideas:g.ideas.filter(i => i.pond !== active)}))
        closeDialog()
      }} />}
    {modal === 'settings' && <Settings close={closeDialog} prefs={prefs} setPrefs={updatePrefs} save={() => backup(garden)}
      restore={text => {
        const incoming: Garden = JSON.parse(text)
        if (!validGarden(incoming)) throw Error('Invalid backup')
        setImport(incoming)
        showDialog('restore')
      }} />}
    {modal === 'restore' && imported && <Confirm title="Restore backup?" message={'This will add '+imported.ponds.length+(imported.ponds.length === 1 ? ' pond and ' : ' ponds and ')+imported.ideas.length+(imported.ideas.length === 1 ? ' idea.' : ' ideas.')+' Your current ponds will stay intact.'}
      close={closeDialog} action="Restore" confirm={() => {
        setGarden(current => restoreGarden(current, imported))
        openBoard(null)
        setList(false)
        setPage(0)
        closeDialog()
      }} />}
  </main>
}
