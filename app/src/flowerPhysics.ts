import type { Position } from './model'

export type Bed = {
  width: number
  height: number
  size: number
  clear: (p: Position) => boolean
}

const clip = (v: number) => Math.max(0, Math.min(1, v))

// Measure contact in the plane of the pond. The illustrated pads are wider
// than they are tall. Include a little space for the wind and the title.
function footprint({width, height, size}: Bed) {
  return { x: (.91*size + 6)/width, y: (.72*size + 19)/height }
}

function nearest(pos: Position, bed: Bed, available: (p: Position) => boolean) {
  if (available(pos)) return pos
  const {width, height} = bed
  for (let d = 6; d < Math.hypot(width, height); d += 6) {
    const count = Math.max(16, Math.ceil(d * Math.PI / 6))
    for (let i = 0; i < count; i++) {
      const a = i * 2 * Math.PI / count
      const x = pos.x + d*Math.cos(a)/width
      const y = pos.y + d*Math.sin(a)/height
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1 && available({x,y})) return {x,y}
    }
  }
  return pos
}

// Reflow on a resize or a new planting without modifying saved coordinates.
// On a drop under the tree, move only the held flower back to open water.
export function arrange(points: Position[], bed: Bed, held = -1) {
  const span = footprint(bed)
  const settled: Position[] = []
  const available = (p: Position) => bed.clear(p) && settled.every(q =>
    Math.hypot((p.x-q.x)/span.x, (p.y-q.y)/span.y) >= .999)
  const result = points.map((p,i) => {
    if (i === held) return p
    const spot = nearest(p, bed, available)
    settled.push(spot)
    return spot
  })
  if (held >= 0) result[held] = nearest(points[held], bed, available)
  return result
}

function slide(p: Position, dx: number, dy: number, bed: Bed, held: boolean) {
  const x = clip(p.x + dx), y = clip(p.y + dy)
  if (held || bed.clear({x,y})) return {x,y}
  // A pad driven into the bank can still slide along it.
  if (dx && bed.clear({x,y:p.y})) return {x,y:p.y}
  if (dy && bed.clear({x:p.x,y})) return {x:p.x,y}
  return p
}

// Resolve contact along the normal, sharing displacement between free pads.
// The held pad only gives way when its neighbors run out of water.
function separate(points: Position[], bed: Bed, span: Position, held: number) {
  const limit = 3 * points.length ** 2
  for (let pass = 0; pass < limit; pass++) {
    let maxDepth = 0
    for (let i = 0; i < points.length; i++) {
      for (let j = i+1; j < points.length; j++) {
        const a = j === held ? j : i, b = j === held ? i : j
        const p = points[a], q = points[b]
        const x = (q.x - p.x)/span.x, y = (q.y - p.y)/span.y
        const d2 = x*x + y*y
        if (d2 >= 1) continue
        const distance = Math.sqrt(d2)
        const depth = 1 - distance
        maxDepth = Math.max(maxDepth, depth)
        const nx = distance ? x/distance : 1, ny = distance ? y/distance : 0
        const push = (a === held ? 1 : .5) * depth
        points[b] = slide(q, nx*push*span.x, ny*push*span.y, bed, false)
        const moved = nx*(points[b].x-q.x)/span.x + ny*(points[b].y-q.y)/span.y
        const rest = Math.max(0, depth - moved)
        if (rest > 1e-8) points[a] = slide(p,-nx*rest*span.x,-ny*rest*span.y,bed,a === held)
      }
    }
    if (maxDepth < .0005) return true
  }
  return false
}

export function push(points: Position[], bed: Bed, held: number, target: Position) {
  const span = footprint(bed)
  const start = points[held]
  const dx = clip(target.x) - start.x, dy = clip(target.y) - start.y
  // Sweep the whole pointer path, even when the OS coalesces fast moves.
  const steps = Math.ceil(Math.hypot(dx/span.x,dy/span.y)*9)
  for (let step = 0; step < steps; step++) {
    const next = points.slice()
    next[held] = slide(points[held], dx/steps, dy/steps, bed, true)
    // When a chain is jammed against the bank, stop at the last valid step.
    if (!separate(next, bed, span, held)) break
    points = next
  }
  return points
}

// Velocities are measured in pond coordinates per second, independent of
// event frequency. Limit the strongest flick to about half a pad of travel.
export type Flow = { points: Position[]; velocity: Position[] }
const still = {x:0,y:0}
const drag = 3.35
export const step = 1/120

export function atRest(points: Position[]): Flow {
  return {points, velocity:points.map(() => still)}
}

export function moving(flow: Flow) {
  return flow.velocity.some(v => v.x !== 0 || v.y !== 0)
}

function limit(v: Position, bed: Bed) {
  const speed = Math.hypot(v.x*bed.width,v.y*bed.height)
  if (speed < 1.6) return still
  const cap = bed.size * 1.8
  return speed > cap ? {x:v.x*cap/speed, y:v.y*cap/speed} : v
}

// Add only the impulse from fresh contact. Once clear, a pad keeps its
// velocity even when the pointer reverses or moves somewhere else.
export function nudge(flow: Flow, bed: Bed, held: number, target: Position, elapsed: number) {
  const points = push(flow.points,bed,held,target)
  const dt = Math.max(.008,Math.min(.08,elapsed))
  const velocity = points.map((p,i) => {
    const dx = p.x - flow.points[i].x, dy = p.y - flow.points[i].y
    const v = flow.velocity[i]
    if (i === held) return still
    if (Math.hypot(dx*bed.width,dy*bed.height)<.01) return v
    return limit({x:v.x + .77*dx/dt,y:v.y + .77*dy/dt},bed)
  })
  return {points,velocity}
}

// Integrate exponential drag exactly over a short step. Correcting velocity
// from the constrained displacement transfers momentum to the next pad and
// removes the component pointing into the bank, preserving sideways drift.
function integrate(flow: Flow, bed: Bed, held: number, dt: number): Flow {
  const decay = Math.exp(-drag*dt)
  const travel = (1-decay)/drag
  const points = flow.points.map((p,i) => {
    const v = flow.velocity[i]
    if (held===i || (!v.x && !v.y)) return p
    return slide(p,v.x*travel,v.y*travel,bed,false)
  })
  if (!separate(points,bed,footprint(bed),held)) return atRest(flow.points)
  const velocity = points.map((p,i) => {
    if (i===held) return still
    const before = flow.points[i]
    return limit({x:(p.x-before.x)*decay/travel,y:(p.y-before.y)*decay/travel},bed)
  })
  return {points,velocity}
}

export function advance(flow: Flow, bed: Bed, held: number, seconds: number) {
  for (let time = Math.min(seconds,2); time>1e-6 && moving(flow); time-=step) {
    flow = integrate(flow,bed,held,Math.min(time,step))
  }
  return flow
}

export function release(flow: Flow, bed: Bed, held: number, flick: Position): Flow {
  const points = arrange(flow.points,bed,held)
  const velocity = flow.velocity.slice()
  // A pad released over the tree settles on clear water. Don't fire it back
  // into the foliage with the velocity of the drag.
  velocity[held] = points[held] === flow.points[held] ? limit(flick,bed) : still
  return {points,velocity}
}
