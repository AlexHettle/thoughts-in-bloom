import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  ChevronLeft, ChevronRight, Maximize, Minimize, MoonStar, Pause, Play, Plus, Sun, Sunrise, Sunset, SunMedium,
} from 'lucide-react'
import Lotus from './Lotus'
import Water from './Water'
import { pondMask, useFlowerPlacement } from './flowerPlacement'
import { advance, arrange, atRest, moving, nudge, push, release, step, type Flow } from './flowerPhysics'
import type { PondClock } from './pondClock'
import { getGrowth } from './boardModel'
import { pageSize, type Idea, type Phase, type Position, type Preferences } from './model'

const icons = { dawn: Sunrise, day: SunMedium, noon: Sun, dusk: Sunset, night: MoonStar }
type Drag = {
  pointer: number; held: number; startX: number; startY: number
  origin: Position; flick: Position; time: number
}
type Motion = { flow: Flow; held: number; time: number }

function Flowers({ group, selected, prefs, open, move }: Pick<PondProps,'selected'|'prefs'|'open'|'move'> & {group: Idea[]}) {
  const many = group.length > 8
  const {bed,geometry} = useFlowerPlacement(many)
  const rest = useMemo(() => geometry ? arrange(group,geometry) : group, [group,geometry])
  const drag = useRef<Drag | null>(null)
  const moved = useRef(false)
  const live = useRef<Motion | null>(null)
  const frame = useRef(0)
  const [preview, setPreview] = useState<{points:Position[]; held:number} | null>(null)
  const members = group.map(idea => idea.id).join(',')
  function cancel() {
    cancelAnimationFrame(frame.current)
    frame.current = 0
    live.current = null
    drag.current = null
    setPreview(null)
  }
  function interrupt(e: PointerEvent<HTMLButtonElement>) {
    // Normal pointer-up also releases capture. Leave the free glide running.
    if (drag.current?.pointer === e.pointerId) cancel()
  }
  useLayoutEffect(() => {
    cancel()
    return () => cancelAnimationFrame(frame.current)
  }, [members])

  function save(points: Position[]) {
    const changes = new Map<string, Position>()
    points.forEach((p,i) => {
      if (p.x !== group[i].x || p.y !== group[i].y) changes.set(group[i].id,p)
    })
    if (changes.size) move(changes)
  }
  useLayoutEffect(() => {
    if (!prefs.motion && live.current) {
      if (live.current.held < 0) save(live.current.flow.points)
      cancel()
    }
  }, [prefs.motion])

  // Advance between input events too. A neighboring pad can leave contact,
  // coast, and bump another pad while the user holds the first one still.
  function advanceTo(now: number) {
    const state = live.current!
    // Keep the fraction of a tick for the next frame. The displayed path
    // then uses the exact same contact steps as the saved endpoint.
    const elapsed = Math.floor((now-state.time)/(1000*step))*step
    if (geometry && elapsed > 0) {
      state.flow = advance(state.flow,geometry,state.held,elapsed)
      state.time += elapsed*1000
    }
    return state
  }
  function display() {
    const {flow, held} = live.current!
    const drifting = moving(flow)
    if (held < 0 && !drifting) {
      cancel()
      return
    }
    setPreview({points:flow.points,held})
    if (drifting && !frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        advanceTo(performance.now())
        display()
      })
    }
  }
  function down(e: PointerEvent<HTMLButtonElement>, held: number) {
    if (e.button !== 0 || !e.isPrimary || !geometry || drag.current) return
    moved.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    const flow = live.current?.flow ?? atRest(rest)
    flow.velocity[held] = {x:0,y:0}
    live.current = {flow,held,time:performance.now()}
    drag.current = {
      pointer:e.pointerId, held, startX:e.clientX, startY:e.clientY, origin:flow.points[held],
      flick:{x:0,y:0}, time:e.timeStamp,
    }
  }
  function slide(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId || !geometry) return
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY
    if (!moved.current && Math.hypot(dx,dy) < 5) return
    moved.current = true
    const state = advanceTo(performance.now())
    const start = state.flow.points[d.held]
    const target = {x:d.origin.x + dx/geometry.width,y:d.origin.y + dy/geometry.height}
    const dt = Math.max(.008,(e.timeStamp - d.time)/1000)
    state.flow = prefs.motion ? nudge(state.flow,geometry,d.held,target,dt)
      : atRest(push(state.flow.points,geometry,d.held,target))
    const end = state.flow.points[d.held]
    const mix = 1 - Math.exp(-dt/.032)
    d.flick = {
      x:d.flick.x*(1-mix) + (end.x-start.x)*mix/dt,
      y:d.flick.y*(1-mix) + (end.y-start.y)*mix/dt,
    }
    d.time = e.timeStamp
    display()
  }
  function up(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.pointer !== e.pointerId) return
    if (!moved.current || !geometry) { cancel(); return }
    drag.current = null
    const state = advanceTo(performance.now())
    const before = state.flow.points[d.held]
    const scale = prefs.motion ? .52*Math.exp(-Math.max(0,e.timeStamp-d.time-20)/48) : 0
    state.flow = release(state.flow,geometry,d.held,{x:d.flick.x*scale,y:d.flick.y*scale})
    state.held = -1
    const after = state.flow.points[d.held]
    if (prefs.motion && after !== before) {
      const dx = (before.x - after.x)*geometry.width
      const dy = (before.y - after.y)*geometry.height
      e.currentTarget.animate([{translate:dx+'px '+dy+'px'},{translate:'0px 0px'}],
        {duration:280,easing:'cubic-bezier(.16,.74,.28,1)'})
    }
    // Commit the endpoint immediately, so closing or switching ponds mid-glide
    // never loses a move and animation frames never cause database writes.
    save(advance(state.flow,geometry,-1,2).points)
    display()
  }

  const points = preview?.points ?? rest
  return <div ref={bed} className={'flowers '+(many ? 'many' : '')} data-flow={preview ? true : undefined} style={{visibility:geometry ? 'visible' : 'hidden'}}>
    {group.map((idea,i) => {
      const {x,y} = points[i]
      // Constrain long labels only where two titles share the same row.
      let labelWidth
      if (geometry) {
        const {width,height,size} = geometry
        labelWidth = points.reduce((limit,q,j) => i !== j && Math.abs(q.y-y)*height < 34
          ? Math.min(limit,Math.abs(q.x-x)*width-5) : limit, size*1.2)
      }
      const stage = prefs.fullBloom ? 4 : getGrowth(idea.items)
      const moving = preview?.held === i
      return <button key={idea.id} className={'flower '+(selected === idea.id ? 'chosen ' : '')+(moving ? 'moving' : '')}
        style={{left:x*100+'%', top:y*100+'%'}} aria-label={idea.title} title={idea.title + ' · Drag to move'}
        onPointerDown={e => down(e,i)} onPointerMove={slide} onPointerUp={up}
        onPointerCancel={interrupt} onLostPointerCapture={interrupt}
        onClick={e => { if (!moved.current || e.detail === 0) open(idea.id); moved.current = false }}>
        <span className="breeze" data-x={x}>
          <Lotus key={stage} seed={idea.id} stage={stage} color={idea.color} className="idea-flower" />
        </span>
        <span className="flower-name" style={{maxWidth:labelWidth}}>{idea.title}</span>
      </button>
    })}
  </div>
}

type PondProps = {
  clock: PondClock
  ideas: Idea[]; selected: string | null; prefs: Preferences; phase: Phase; fullscreen: boolean
  open: (id: string) => void; move: (positions: Map<string, Position>) => void
  plant: () => void; settings: () => void; pause: () => void; expand: () => void
  page: number; setPage: (page: number) => void
}

export default function PondView({ clock, ideas, selected, prefs, phase, fullscreen, open, move, plant, settings, pause, expand, page, setPage }: PondProps) {
  const Light = icons[phase]
  const pages = Math.ceil(ideas.length/pageSize)
  const group = ideas.slice(page*pageSize,(page+1)*pageSize)
  return <section className="pond" aria-label="Idea pond">
    <div className="print" />
    <div className="water-plane" style={{maskImage:pondMask}}>
      <Water clock={clock} phase={phase} motion={prefs.motion} />
      {!!group.length && <Flowers group={group} selected={selected} prefs={prefs} open={open} move={move} />}
    </div>
    <div className="light" />
    {!ideas.length ? (
      <div className="welcome">
        <button tabIndex={-1} className="hero-art" aria-label="Start an idea" onClick={plant}>
          <span className="breeze"><Lotus hero stage={4} color="#f38ba1" className="hero-lotus" /></span>
        </button>
        <h1>Your pond awaits</h1>
        <p>Watch your ideas bloom as you write, sketch, and add images.</p>
        <button className="primary plant" onClick={plant}><Plus />Plant your first idea</button>
      </div>
    ) : (
        <div className="plant-tools">
          {pages > 1 && <div className="glass page-controls">
            <button aria-label="Previous flowers" className="icon" onClick={() => setPage((page+pages-1)%pages)}><ChevronLeft /></button>
            {page+1} / {pages}
            <button aria-label="More flowers" className="icon" onClick={() => setPage((page+1)%pages)}><ChevronRight /></button>
          </div>}
          <button className="primary plant" onClick={plant} title="Plant an idea (Ctrl+N)"><Plus />Plant an idea</button>
        </div>
    )}
    <button className="weather glass" onClick={settings} title="Change appearance">
      <Light size={18} /><span>{phase}</span>{!!ideas.length && <span className="count">{ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'}</span>}
    </button>
    <div className="pond-tools glass">
      <button className="icon" title={prefs.motion ? 'Pause animation' : 'Resume animation'} aria-label={prefs.motion ? 'Pause animation' : 'Resume animation'} onClick={pause}>
        {prefs.motion ? <Pause /> : <Play />}
      </button>
      <span />
      <button className="icon" title={fullscreen ? 'Exit full screen (F11)' : 'Full screen (F11)'} aria-label={fullscreen ? 'Exit full screen' : 'Full screen'} onClick={expand}>
        {fullscreen ? <Minimize /> : <Maximize />}
      </button>
    </div>
  </section>
}
