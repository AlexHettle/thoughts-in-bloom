import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import {
  ChevronDown, Eraser, Feather, GripHorizontal, Hand, ImagePlus, Maximize, Minus, MousePointer2,
  Pencil, Plus, Redo2, Trash2, Type, Undo2,
} from 'lucide-react'
import type { BoardImage, BoardItem, BoardStroke, BoardText, Point } from './boardModel'
import './whiteboard.css'

type Props = {
  ideaId: string
  items: BoardItem[]
  onChange: (items: BoardItem[]) => void
}
const tools = [
  ['select', 'Select and move', MousePointer2],
  ['hand', 'Pan', Hand],
  ['text', 'Write', Type],
  ['pen', 'Draw', Pencil],
  ['eraser', 'Erase strokes', Eraser],
] as const
type Tool = typeof tools[number][0]
const keys: Record<string, Tool> = { v: 'select', h: 'hand', t: 'text', p: 'pen', e: 'eraser' }
const colors = [
  ['Ink', '#203b37'], ['Vermilion', '#bf412b'], ['Jade', '#27745d'],
  ['Indigo', '#3d558c'], ['Ochre', '#a36a19'],
]
const inkColor = (hex: string) => 'var(--ink-' + hex.slice(1) + ', ' + hex + ')'
type View = Point & { zoom: number }
type Gesture = { pointer: number; start: Point } & (
  | { mode: 'pan'; view: View; writeOnTap: boolean }
  | { mode: 'move' | 'resize'; original: BoardItem; next?: BoardItem }
  | { mode: 'draw'; points: Point[]; next: BoardStroke }
  | { mode: 'erase'; ids: Set<string>; previous: Point }
)
const home: View = { x: 0, y: 0, zoom: 1 }
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const toWorld = (p: Point, view: View) => ({ x: (p.x - view.x) / view.zoom, y: (p.y - view.y) / view.zoom })
function around(view: View, zoom: number, from: Point, to = from): View {
  const world = toWorld(from, view)
  zoom = clamp(zoom, 0.01, 5)
  return { x: to.x - world.x * zoom, y: to.y - world.y * zoom, zoom }
}
function replace(items: BoardItem[], item: BoardItem): BoardItem[] {
  return items.some(i => i.id === item.id) ? items.map(i => i.id === item.id ? item : i) : [...items, item]
}

function stroke(id: string, points: Point[], size: number, color: string): BoardStroke {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
  for (const p of points) {
    left = Math.min(p.x, left)
    top = Math.min(p.y, top)
    right = Math.max(p.x, right)
    bottom = Math.max(p.y, bottom)
  }
  const x = left - size / 2, y = top - size / 2
  return {
    id, type: 'pen', color, size, x, y, w: right - left + size, h: bottom - top + size,
    points: points.map(p => ({ x: p.x - x, y: p.y - y })),
  }
}

// Midpoint quadratic segments soften the corners of sparse mouse and tablet samples.
function path(points: Point[]) {
  const pair = (p: Point) => p.x + ' ' + p.y
  let d = 'M' + pair(points[0])
  for (let i = 1; i < points.length - 1; i++) {
    d += 'Q' + pair(points[i]) + ' ' + pair(midpoint(points[i], points[i + 1]))
  }
  return d + 'L' + pair(points[points.length - 1])
}

const Item = memo(function Item({ item }: { item: BoardItem }) {
  const frame = { left: item.x, top: item.y, width: item.w, height: item.h }
  if (item.type === 'image') {
    return <img className="wb-item" data-item={item.id} draggable={false} style={frame} alt="Board attachment" src={item.src} />
  }
  if (item.type === 'text') {
    return <div data-item={item.id} className="wb-item wb-copy" style={{ ...frame, fontSize: item.size, color: inkColor(item.color) }}>{item.text}</div>
  }
  const d = path(item.points)
  return (
    <svg className="wb-item wb-stroke" style={frame} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={inkColor(item.color)} strokeWidth={item.size} />
      <path data-item={item.id} data-stroke="" d={d} stroke="transparent" strokeWidth={item.size + 11} />
    </svg>
  )
})

async function readImage(file: File) {
  if (!/^image\/(jpeg|png|gif|webp|bmp|avif)$/i.test(file.type)) throw new Error('Use a PNG, JPEG, GIF, WebP, BMP or AVIF image.')
  if (file.size > 32 * 1024 * 1024) throw new Error('Choose an image smaller than 32 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const factor = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * factor))
    canvas.height = Math.max(1, Math.round(bitmap.height * factor))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not load image.')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return { src: canvas.toDataURL('image/webp', 0.9), width: canvas.width, height: canvas.height }
  } finally {
    bitmap.close()
  }
}

export default function Whiteboard({ ideaId, items, onChange }: Props) {
  const board = useRef<HTMLDivElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const current = useRef({ items, onChange })
  useLayoutEffect(() => { current.current = { items, onChange } }, [items, onChange])

  const [tool, setTool] = useState<Tool>('select')
  const [color, setColor] = useState(colors[0][1])
  const [penSize, setPenSize] = useState(3)
  const [fontSize, setFontSize] = useState(18)
  const [selected, select] = useState<string | null>(null)
  const [draft, setDraft] = useState<BoardText | null>(null)
  const [preview, setPreview] = useState<BoardItem | null>(null)
  const [erased, setErased] = useState<Set<string> | null>(null)
  const [space, setSpace] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [notice, setNotice] = useState('')
  const [view, setView] = useState(home)
  const [past, setPast] = useState<BoardItem[][]>([])
  const [future, setFuture] = useState<BoardItem[][]>([])
  const editStart = useRef<BoardItem[] | null>(null)
  const gesture = useRef<Gesture | null>(null)
  const touches = useRef(new Map<number, Point>())
  const shown = preview || draft
  const visible = shown ? replace(items, shown) : items
  const active = visible.find(item => item.id === selected)
  const ink = active?.type === 'text' || active?.type === 'pen' ? active : null
  const textMode = tool === 'text' || ink?.type === 'text'

  function saveUndo(snapshot: BoardItem[]) {
    setPast(old => [...old.slice(-59), snapshot])
    setFuture([])
  }
  function update(next: BoardItem[], remember = true) {
    if (remember) saveUndo(current.current.items)
    current.current.items = next
    current.current.onChange(next)
  }
  // Publish every character for autosave. Treat one editing session as a single board undo.
  function finishEdit() {
    const before = editStart.current
    if (!before) return
    if (current.current.items !== before) saveUndo(before)
    editStart.current = null
    setDraft(null)
    if (!current.current.items.some(item => item.id === selected)) select(null)
  }
  function cancelGesture() {
    gesture.current = null
    setPreview(null)
    setErased(null)
  }
  function choose(next: Tool) {
    finishEdit()
    cancelGesture()
    setTool(next)
    select(null)
    board.current?.focus({ preventScroll: true })
  }
  function undo(redo = false) {
    const before = editStart.current
    const edited = before && before !== current.current.items
    const stack = edited ? [...past, before] : past
    choose('select')
    if (redo) {
      if (!future.length || edited) return
      setPast([...stack, current.current.items])
      setFuture(future.slice(0, -1))
      update(future[future.length - 1], false)
    } else if (stack.length) {
      setPast(stack.slice(0, -1))
      setFuture([...(edited ? [] : future), current.current.items])
      update(stack[stack.length - 1], false)
    }
  }
  function removeSelection() {
    choose('select')
    if (current.current.items.some(i => i.id === selected)) {
      update(current.current.items.filter(i => i.id !== selected))
    }
  }

  function center(): Point {
    const el = board.current!
    return { x: el.clientWidth / 2, y: el.clientHeight / 2 }
  }
  function local(p: { clientX: number; clientY: number }): Point {
    const rect = board.current!.getBoundingClientRect()
    return { x: p.clientX - rect.left, y: p.clientY - rect.top }
  }
  function framed(all: BoardItem[], c: Point) {
    if (!all.length) return home
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const i of all) {
      left = Math.min(left, i.x)
      top = Math.min(top, i.y)
      right = Math.max(right, i.x + i.w)
      bottom = Math.max(bottom, i.y + i.h)
    }
    const zoom = Math.max(0.01, Math.min(1, (c.x * 2 - 48) / (right - left), (c.y * 2 - 48) / (bottom - top)))
    return { zoom, x: c.x - (left + right) * zoom / 2, y: c.y - (top + bottom) * zoom / 2 }
  }
  function fit() { setView(framed(current.current.items, center())) }

  useLayoutEffect(() => {
    const el = board.current!
    fit()
    let width = el.clientWidth, height = el.clientHeight
    const resize = new ResizeObserver(() => {
      if (el.clientWidth && el.clientHeight && (width !== el.clientWidth || height !== el.clientHeight)) {
        const dx = (el.clientWidth - width) / 2, dy = (el.clientHeight - height) / 2
        width = el.clientWidth
        height = el.clientHeight
        const c = center()
        const all = current.current.items
        setView(v => {
          const x = v.x + dx, y = v.y + dy
          const offscreen = all.length && all.every(i => x + i.x * v.zoom > c.x * 2 || y + i.y * v.zoom > c.y * 2 ||
            x + (i.x + i.w) * v.zoom < 0 || y + (i.y + i.h) * v.zoom < 0)
          return offscreen ? framed(all, c) : { ...v, x, y }
        })
      }
    })
    resize.observe(el)
    function wheel(e: WheelEvent) {
      e.preventDefault()
      if (gesture.current) return
      const cursor = local(e)
      const unit = e.deltaMode === 1 ? 16 : 1
      setView(v => e.ctrlKey || e.metaKey
        ? around(v, v.zoom * Math.exp(-unit * e.deltaY / 260), cursor)
        : { ...v, x: v.x - unit * (e.deltaX + (e.shiftKey ? e.deltaY : 0)), y: v.y - unit * (e.shiftKey ? 0 : e.deltaY) })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    const release = () => { setSpace(false); touches.current.clear(); cancelGesture() }
    window.addEventListener('blur', release)
    return () => {
      resize.disconnect()
      el.removeEventListener('wheel', wheel)
      window.removeEventListener('blur', release)
    }
  }, [ideaId])

  function measure(item: BoardText) {
    const el = ruler.current!
    el.style.width = item.w + 'px'
    el.style.fontSize = item.size + 'px'
    el.textContent = item.text + '\u200b'
    return { ...item, h: el.offsetHeight + 1 }
  }
  function changeText(item: BoardText, caret?: number) {
    const next = measure(item)
    setDraft(next)
    const all = current.current.items
    update(next.text ? replace(all, next) : all.filter(i => i.id !== next.id), false)
    if (caret !== undefined) {
      const y = next.y + measure({ ...next, text: next.text.slice(0, caret) }).h
      const h = board.current!.clientHeight
      setView(v => {
        const pos = v.y + y * v.zoom
        const dy = clamp(pos, Math.min(h - 10, next.size * v.zoom * 1.6 + 10), h - 10) - pos
        return dy ? { ...v, y: v.y + dy } : v
      })
    }
  }
  function edit(item: BoardText) {
    finishEdit()
    editStart.current = current.current.items
    setTool('select')
    select(item.id)
    setDraft(item)
  }
  function write(at?: Point, text = '') {
    const c = center()
    const width = Math.min(410 * view.zoom, Math.max(120, 2 * c.x - 52))
    const pos = toWorld({
      x: at ? clamp(at.x, 12, Math.max(12, 2 * c.x - 160)) : c.x - width / 2,
      y: at ? clamp(at.y - 10, 10, 2 * c.y - 44) : Math.min(42, c.y),
    }, view)
    const item = measure({
      type: 'text', id: crypto.randomUUID(), ...pos, text, size: fontSize, color,
      w: Math.max(90, Math.min(width, 2 * c.x - (pos.x * view.zoom + view.x) - 18) / view.zoom), h: 1,
    })
    edit(item)
    if (text) changeText(item)
  }

  function styleItem(changes: { color?: string; size?: number }) {
    if (changes.color) setColor(changes.color)
    if (changes.size) (textMode ? setFontSize : setPenSize)(changes.size)
    if (!ink) return
    const next = { ...ink, ...changes }
    if (draft && next.type === 'text') {
      changeText(next)
      editor.current?.focus({ preventScroll: true })
    } else if (next.type === 'pen' && changes.size) {
      const points = next.points.map(p => ({ x: p.x + next.x, y: p.y + next.y }))
      update(replace(items, stroke(next.id, points, next.size, next.color)))
    } else update(replace(items, next.type === 'text' ? measure(next) : next))
  }

  async function insertImage(file: File, location = center()) {
    choose('select')
    setNotice('Adding image…')
    try {
      const image = await readImage(file)
      if (!board.current) return
      const c = center()
      const size = Math.max(0.001, Math.min(1, (c.x * 1.6) / image.width, (c.y * 1.4) / image.height)) / view.zoom
      const w = size * image.width, h = size * image.height
      const point = toWorld(location, view)
      const item: BoardImage = {
        type: 'image', id: crypto.randomUUID(), x: point.x - w / 2, y: point.y - h / 2,
        w, h, src: image.src,
      }
      update([...current.current.items, item])
      select(item.id)
      setNotice('')
    } catch (error) {
      setNotice(error instanceof DOMException ? 'This image could not be opened.' : (error as Error).message)
    }
  }

  useEffect(() => {
    function paste(event: ClipboardEvent) {
      const target = event.target as HTMLElement
      if (target !== editor.current && target.closest?.('input, textarea, [contenteditable]')) return
      if (document.querySelector('dialog[open]')) return
      const file = event.clipboardData?.files[0]
      const text = event.clipboardData?.getData('text/plain')
      if (file) {
        event.preventDefault()
        void insertImage(file)
      } else if (text && !draft) {
        event.preventDefault()
        write(undefined, text)
      }
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  })

  function resizeItem(item: BoardItem, dx: number, dy: number): BoardItem {
    if (item.type === 'text') return measure({ ...item, w: clamp(item.w + dx, 82, 6400) })
    const minSize = item.type === 'pen' ? 6 : 34
    const scale = clamp(1 + (item.w * dx + item.h * dy) / (item.w ** 2 + item.h ** 2),
      minSize / Math.max(item.w, item.h), 12000 / Math.max(item.w, item.h))
    const frame = { w: item.w * scale, h: item.h * scale }
    if (item.type === 'image') return { ...item, ...frame }
    return { ...item, ...frame, size: item.size * scale,
      points: item.points.map(p => ({ x: p.x * scale, y: p.y * scale })) }
  }
  function eraseAt(g: Extract<Gesture, { mode: 'erase' }>, end: Point) {
    const rect = board.current!.getBoundingClientRect()
    const steps = Math.max(1, Math.ceil(distance(g.previous, end) / 6))
    const initial = g.ids.size
    for (let i = 1; i <= steps; i++) {
      const el = document.elementFromPoint(
        rect.left + g.previous.x + (end.x - g.previous.x) * i / steps,
        rect.top + g.previous.y + (end.y - g.previous.y) * i / steps)
      const id = el?.getAttribute('data-item')
      if (id && el?.hasAttribute('data-stroke')) g.ids.add(id)
    }
    g.previous = end
    if (g.ids.size !== initial) setErased(new Set(g.ids))
  }

  function pointerDown(e: PointerEvent<HTMLDivElement>) {
    const target = e.target as Element
    if (target === editor.current || target.closest('button') || e.button > 1) return
    const start = local(e)
    const pointer = e.pointerId
    e.preventDefault()
    e.currentTarget.setPointerCapture(pointer)
    if (e.pointerType === 'touch') {
      touches.current.set(pointer, start)
      if (touches.current.size >= 2) return cancelGesture()
    }
    finishEdit()
    e.currentTarget.focus({ preventScroll: true })
    const hit = target.closest('[data-item]')?.getAttribute('data-item')
    const item = current.current.items.find(i => i.id === hit)
    const world = toWorld(start, view)
    if (space || e.button === 1 || tool === 'hand') {
      gesture.current = { mode: 'pan', pointer, start, view, writeOnTap: false }
    } else if (tool === 'pen') {
      const points = [world]
      const next = stroke(crypto.randomUUID(), points, penSize, color)
      gesture.current = { mode: 'draw', pointer, start, points, next }
      setPreview(next)
    } else if (tool === 'eraser') {
      gesture.current = { mode: 'erase', pointer, start, previous: start, ids: new Set() }
      eraseAt(gesture.current, start)
    } else if (tool === 'text') {
      if (item?.type === 'text') edit(item)
      else write(start)
    } else if (item) {
      select(item.id)
      gesture.current = { mode: target.hasAttribute('data-resize') ? 'resize' : 'move', pointer, start, original: item }
    } else {
      select(null)
      gesture.current = { mode: 'pan', pointer, start, view, writeOnTap: !selected && !draft && !items.length }
    }
  }

  function pointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!gesture.current && !touches.current.has(e.pointerId)) return
    const p = local(e)
    if (touches.current.has(e.pointerId)) {
      const [a, b] = touches.current.values()
      touches.current.set(e.pointerId, p)
      if (a && b) {
        const [c, d] = touches.current.values()
        const factor = distance(c, d) / Math.max(1, distance(a, b))
        setView(v => around(v, v.zoom * factor, midpoint(a, b), midpoint(c, d)))
        return
      }
    }
    const g = gesture.current
    if (!g || g.pointer !== e.pointerId) return
    const dx = p.x - g.start.x, dy = p.y - g.start.y
    if (g.mode === 'pan') {
      setView({ ...g.view, x: g.view.x + dx, y: g.view.y + dy })
    } else if (g.mode === 'erase') {
      eraseAt(g, p)
    } else if (g.mode === 'draw') {
      const samples = e.nativeEvent.getCoalescedEvents?.() || []
      for (const sample of samples.length ? samples : [e]) {
        const point = toWorld(local(sample), view)
        if (distance(point, g.points[g.points.length - 1]) * view.zoom > 0.9) {
          g.points.push({ x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 })
        }
      }
      g.next = stroke(g.next.id, g.points, penSize, color)
      setPreview(g.next)
    } else if (g.next || Math.hypot(dx, dy) > 3) {
      const item = g.original
      g.next = g.mode === 'move'
        ? { ...item, x: item.x + dx / view.zoom, y: item.y + dy / view.zoom }
        : resizeItem(item, dx / view.zoom, dy / view.zoom)
      setPreview(g.next)
    }
  }

  function pointerUp(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    touches.current.delete(e.pointerId)
    if (!g || g.pointer !== e.pointerId) return
    cancelGesture()
    if (g.mode === 'pan') {
      if (g.writeOnTap && distance(g.start, local(e)) < 4) write(g.start)
    } else if (g.mode === 'erase') {
      if (g.ids.size) update(current.current.items.filter(i => !g.ids.has(i.id)))
    } else if (g.next) {
      update(replace(current.current.items, g.next))
    } else if (g.mode === 'move' && g.original.type === 'text') edit(g.original)
  }

  function keyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.nativeEvent.isComposing) return
    const key = e.key.toLowerCase()
    const cmd = e.ctrlKey || e.metaKey
    if (key === 'escape' && (draft || selected || tool !== 'select' || gesture.current)) {
      e.stopPropagation()
      e.preventDefault()
      choose('select')
      return
    }
    if (draft || (e.target as HTMLElement).tagName === 'SELECT') {
      if (draft && cmd && key === 'enter') choose('select')
      return
    }
    if (cmd && (key === 'z' || key === 'y')) {
      e.preventDefault()
      undo(key === 'y' || e.shiftKey)
    } else if (!cmd && !e.altKey) {
      if (keys[key]) choose(keys[key])
      else if (key === 'i') picker.current?.click()
      else if (key === '0') fit()
      else if (key === ' ' && e.target === board.current) setSpace(true)
      else if ((key === 'backspace' || key === 'delete') && active) removeSelection()
      else if (key === 'enter' && e.target === board.current) {
        if (active?.type === 'text') edit(active)
        else write()
      } else if (key.startsWith('arrow') && active) {
        const d = e.shiftKey ? 10 : 1
        const x = active.x + (key === 'arrowright' ? d : key === 'arrowleft' ? -d : 0)
        const y = active.y + (key === 'arrowdown' ? d : key === 'arrowup' ? -d : 0)
        update(replace(items, { ...active, x, y }))
      } else return
      e.preventDefault()
    }
  }

  const zoom = view.zoom
  const size = ink?.size ?? (textMode ? fontSize : penSize)
  const sizes = textMode ? [14, 18, 24, 32, 42] : [1.5, 3, 6, 12, 20]
  if (!sizes.includes(size)) sizes.push(size)
  const canUndo = past.length > 0 || (!!editStart.current && editStart.current !== items)
  const grid = 20 * 2 ** Math.max(0, Math.round(-Math.log2(zoom)))
  const editingStyle = (e: PointerEvent) => { if (draft) e.preventDefault() }
  return (
    <div className="wb" onKeyDown={keyDown} onKeyUp={e => { if (e.key === ' ') setSpace(false) }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setSpace(false) }}>
      <div className="wb-toolbar" role="group" aria-label="Whiteboard tools">
        {tools.map(([id, label, Icon], index) => (
          <button type="button" key={id} title={label + ' (' + Object.keys(keys)[index].toUpperCase() + ')'}
            aria-label={label} aria-pressed={tool === id} onClick={() => choose(id)}>
            <Icon size={18} />
          </button>
        ))}
        <button type="button" title="Add image (I)" aria-label="Add image" onClick={() => picker.current?.click()}>
          <ImagePlus size={18} />
        </button>
        <input ref={picker} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif"
          onChange={e => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void insertImage(file)
          }} />
        <span className="wb-rule" />
        <button type="button" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo}
          onPointerDown={editingStyle} onClick={() => undo()}><Undo2 size={18} /></button>
        <button type="button" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!future.length || (draft !== null && canUndo)}
          onClick={() => undo(true)}><Redo2 size={18} /></button>
      </div>

      <div className="wb-board" ref={board} tabIndex={0} role="region" aria-label="Idea whiteboard"
        data-tool={space ? 'hand' : tool} data-drop={dropping}
        style={{ backgroundSize: grid * zoom + 'px ' + grid * zoom + 'px', backgroundPosition: view.x + 'px ' + view.y + 'px' }}
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
        onPointerCancel={e => { touches.current.delete(e.pointerId); cancelGesture() }}
        onDoubleClick={e => { if (e.target === board.current && tool === 'select' && !draft) write(local(e)) }}
        onDragOver={e => { e.preventDefault(); setDropping(true) }}
        onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false) }}
        onDrop={e => {
          e.preventDefault()
          setDropping(false)
          if (e.dataTransfer.files[0]) void insertImage(e.dataTransfer.files[0], local(e))
        }}>
        {!visible.length && tool === 'select' && !space &&
          <button type="button" className="wb-start" onClick={() => write()}>
            <Feather size={32} strokeWidth={1.3} />
            <span>Click to start writing</span>
            <small>Or draw, paste, or drop an image here</small>
          </button>}
        <div className="wb-scene" style={{ transform: 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + zoom + ')' }}>
          {visible.map(item => item.id === draft?.id || erased?.has(item.id) ? null : <Item key={item.id} item={item} />)}
          {draft && <textarea className="wb-copy wb-item" ref={editor} autoFocus value={draft.text}
            style={{ left: draft.x, top: draft.y, width: draft.w, height: draft.h, color: inkColor(draft.color), fontSize: draft.size }}
            placeholder="Write here…" aria-label="Board text" onChange={e => changeText({ ...draft, text: e.target.value }, e.target.selectionStart)}
            onBlur={e => { if (!e.relatedTarget?.closest('.wb-size')) finishEdit() }} />}
        </div>
        {active && (
          <div className="wb-selection" style={{
            left: active.x * zoom + view.x - 5, top: active.y * zoom + view.y - 5,
            width: active.w * zoom + 10, height: active.h * zoom + 10,
          }}>
            {active.type === 'text' && active.text &&
              <span className="wb-grip" data-item={active.id} title="Drag to move text"><GripHorizontal size={14} /></span>}
            {(!draft || draft.text) && <span className="wb-resize" title="Drag to resize" data-item={active.id} data-resize="" />}
          </div>
        )}
        <div className="wb-ruler wb-copy" ref={ruler} aria-hidden="true" />
        {dropping && <span className="wb-drop">Drop to add image</span>}
        {notice && <button type="button" className="wb-notice" onClick={() => setNotice('')}><span role="status">{notice}</span></button>}
      </div>

      <div className="wb-footer">
        <div className="wb-zoom" role="group" aria-label="Zoom">
          <button type="button" title="Zoom out" aria-label="Zoom out" onClick={() => setView(around(view, zoom / 1.25, center()))}><Minus size={15} /></button>
          <button type="button" title="Actual size" aria-label="Actual size" onClick={() => setView(around(view, 1, center()))}>{Math.round(zoom * 100)}%</button>
          <button type="button" title="Zoom in" aria-label="Zoom in" onClick={() => setView(around(view, zoom * 1.25, center()))}><Plus size={15} /></button>
          <button type="button" title="Fit all (0)" aria-label="Fit all" onClick={fit}><Maximize size={15} /></button>
        </div>
        {ink || textMode || tool === 'pen' ? (
          <div className="wb-ink" role="group" aria-label="Ink settings">
            {colors.map(([name, hex]) =>
              <button type="button" className="wb-color" key={name} title={name} aria-label={name}
                aria-pressed={(ink?.color ?? color) === hex} onPointerDown={editingStyle} onClick={() => styleItem({ color: hex })}>
                <span style={{ background: inkColor(hex) }} />
              </button>)}
            <label className="wb-size">
              <select aria-label={textMode ? 'Text size' : 'Stroke width'} value={size}
                onBlur={e => { if (e.relatedTarget !== editor.current) finishEdit() }}
                onChange={e => styleItem({ size: Number(e.target.value) })}>
                {sizes.map(s => <option key={s} value={s}>{Number(s.toFixed(1))}</option>)}
              </select>
              <ChevronDown size={12} />
            </label>
          </div>
        ) : !active ? (
          <span className="wb-help">{tool === 'eraser' ? 'Drag over strokes to erase' :
            tool === 'hand' ? 'Drag to pan' : 'Double-click to write'}</span>
        ) : null}
        {active && <button type="button" className="wb-delete" title="Delete selected (Delete)" aria-label="Delete selected"
          onClick={removeSelection}><Trash2 size={16} /></button>}
      </div>
    </div>
  )
}
