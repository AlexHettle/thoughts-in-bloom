import { isBoardItem, type BoardItem } from './boardModel'

export const colors = [
  ['Sakura', '#ed819b'], ['Vermilion', '#ee5b41'], ['Marigold', '#f5af36'],
  ['Ivory', '#fff6d8'], ['Jade', '#56c69d'], ['Sky', '#65bcf2'], ['Wisteria', '#ae8fe7'],
] as const

export type Phase = 'dawn' | 'day' | 'noon' | 'dusk' | 'night'
export type Theme = 'auto' | 'light' | 'dark'
export type Preferences = { theme: Theme; fullBloom: boolean; motion: boolean }
export type Pond = { id: string; name: string }
export type Position = { x: number; y: number }
export type Idea = Position & {
  id: string; pond: string; title: string; color: string; updated: number; items: BoardItem[]
}
export type Garden = {
  version: 1; ponds: Pond[]; active: string; ideas: Idea[]; prefs: Preferences
}
export type Delta = {
  state: Omit<Garden, 'ideas'> & { ideas: Omit<Idea, 'items'>[] }
  boards: [string, BoardItem[]][]
  deleted: string[]
}

declare global {
  interface Window {
    desktop?: {
      load: () => Promise<Garden | null>
      save: (delta: Delta) => boolean
      backup: (data: string) => Promise<boolean>
      control: (command: 'close' | 'minimize' | 'maximize' | 'fullscreen') => void
      onWindow: (update: (maximized: boolean, fullscreen: boolean) => void) => () => void
    }
  }
}

export function newGarden(): Garden {
  const id = crypto.randomUUID()
  return {
    version: 1, ponds: [{ id, name: 'My Pond' }], active: id, ideas: [],
    prefs: { theme: 'auto', fullBloom: false, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches },
  }
}

export function phaseAt(theme: Theme, hour: number): Phase {
  if (theme === 'dark') return 'night'
  if (theme === 'light') return 'day'
  if (hour < 5 || hour >= 20) return 'night'
  if (hour < 8) return 'dawn'
  if (hour >= 17) return 'dusk'
  if (hour >= 11 && hour < 14) return 'noon'
  return 'day'
}

export function changes(previous: Garden | null, next: Garden): Delta {
  const stored = new Map(previous?.ideas.map(i => [i.id, i.items]))
  const boards: Delta['boards'] = []
  const ideas = next.ideas.map(({ items, ...info }) => {
    if (stored.get(info.id) !== items) boards.push([info.id, items])
    stored.delete(info.id)
    return info
  })
  return { state: { ...next, ideas }, boards, deleted: [...stored.keys()] }
}

const unique = (values: {id: string}[]) => new Set(values.map(v => v.id)).size === values.length
const name = (s: unknown) => typeof s === 'string' && !!s.trim()
const fraction = (v: number) => Number.isFinite(v) && v >= 0 && v <= 1

export function validGarden(g: Garden): boolean {
  return g?.version === 1 && Array.isArray(g.ponds) && g.ponds.length > 0 &&
    g.ponds.every(p => p && name(p.id) && name(p.name)) && unique(g.ponds) &&
    g.ponds.some(p => p.id === g.active) && Array.isArray(g.ideas) &&
    g.ideas.every(i => i && name(i.id) && i.id !== 'state' && name(i.title) &&
      typeof i.color === 'string' && /^#[a-fA-F0-9]{6}$/.test(i.color) && fraction(i.x) && fraction(i.y) &&
      Number.isFinite(i.updated) && Math.abs(i.updated) <= 8.64e15 && g.ponds.some(p => p.id === i.pond) &&
      Array.isArray(i.items) && i.items.every(isBoardItem) && unique(i.items)) &&
    unique(g.ideas) && !!g.prefs && ['auto', 'light', 'dark'].includes(g.prefs.theme) &&
    typeof g.prefs.motion === 'boolean' && typeof g.prefs.fullBloom === 'boolean'
}

// Restore as additional ponds. Remapping avoids overwriting any current idea.
export function restoreGarden(current: Garden, other: Garden): Garden {
  if (!validGarden(other)) throw Error('Invalid pond backup')
  const mapping = new Map<string, string>()
  const used = new Set(current.ponds.map(p => p.name))
  const restored = other.ponds.map(pond => {
    const id = crypto.randomUUID()
    mapping.set(pond.id, id)
    let name = pond.name
    for (let n = 2; used.has(name); n++) name = pond.name + ' (' + n + ')'
    used.add(name)
    return { id, name }
  })
  return {
    ...current, active: mapping.get(other.active)!, ponds: [...current.ponds, ...restored],
    ideas: [...current.ideas, ...other.ideas.map(i => ({...i, id: crypto.randomUUID(), pond: mapping.get(i.pond)!}))],
  }
}

export const pageSize = 12

// A staggered arrangement leaves room for titles and avoids a rigid grid.
// After a drag or removal, choose the next free spot with the most space.
const slots = [
  [.50,.45],[.197,.25],[.795,.66],[.285,.69],[.706,.26],
  [.505,.849],[.383,.057],[.945,.51],[.082,.59],[.693,.92],
  [.026,.03],[.315,.465],
]
export function nextPosition(ideas: Idea[]): Position {
  const nearby = ideas.slice(ideas.length - ideas.length % pageSize)
  const spot = slots.find(([x,y]) => nearby.every(i => Math.hypot((i.x-x)*1.6, i.y-y) > .24)) ??
    [...slots].sort((a,b) => distance(b) - distance(a))[0]
  function distance([x,y]: number[]) {
    return Math.min(...nearby.map(i => Math.hypot((i.x-x)*1.6, i.y-y)))
  }
  return { x: spot[0], y: spot[1] }
}
