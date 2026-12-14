// The pond is viewed at a low angle. Solve the waves in the plane of the
// water and project them back to the same perspective as the lily pads.
const squash = .54
const tick = 1 / 60
const {sin,cos,abs,min,max,hypot} = Math

function surface(width: number, height: number) {
  const cell = max(2.4,width/550,height/300)
  const w = Math.ceil(width/cell), h = Math.ceil(height/(cell*squash))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const paint = canvas.getContext('2d')!
  const light = paint.createImageData(w,h)
  let current = new Float32Array(w*h), last = new Float32Array(w*h)

  // A damped wave equation. Pads and fingertips displace the same surface,
  // so overlapping waves can reinforce one another or cancel out.
  function advance() {
    for (let y=1;y<h-1;y++) {
      const end = y*w+w-1
      for (let i=y*w+1;i<end;i++) {
        const height = current[i]
        const curve = current[i-w]+current[i+w]+current[i-1]+current[i+1]-4*height
        last[i] = height + .958*(height-last[i]) + .376*curve
      }
    }
    const swap = last
    last = current
    current = swap
  }

  // A tap depresses a small patch and lifts the water around its rim.
  // The wave solver carries the resulting crest outwards from there.
  function press(cx:number, cy:number, strength:number, radius=5.5) {
    for (let j=max(1,Math.floor(cy-2*radius));j<=min(h-2,cy+2*radius);j++) {
      for (let i=max(1,Math.floor(cx-2*radius));i<=min(w-2,cx+2*radius);i++) {
        const u = 2*((i-cx)**2+(j-cy)**2)/(radius*radius)
        const height = strength*(u-1)*Math.exp(-u)
        const p = j*w+i
        current[p] += height
        last[p] += .79*height
      }
    }
  }

  // Sweep a soft pressure ridge around the contact. Its leading edge pushes
  // water up, and the water behind it draws back into the vacated space.
  function displace(x:number, y:number, dx:number, dy:number, radius:number, force:number, submerged:boolean) {
    const r = radius/cell, travel = hypot(dx,dy)
    const nx = dx/travel, ny = dy/travel
    // Keep even a single long pointer event continuous across the pond.
    const count = min(submerged ? 480 : 40,Math.ceil(travel/(cell*1.65)))
    const amount = min(1.5,travel/(count*cell)) * force
    const pressure = amount * (submerged ? .65 : 1)
    const spread = max(2.8,r*.133)
    const extent = r+spread
    for (let k=0;k<count;k++) {
      const u = (k+.5)/count
      const cx = (x+u*dx)/cell, cy = (y+u*dy)/cell
      // A fingertip also presses into the water along its path. This
      // trough feeds two continuous crests that roll away on either side.
      if (submerged) press(cx,cy,amount*.84,4.6)
      const top = max(1,Math.floor(cy-extent)), bottom = min(h-2,Math.ceil(cy+extent))
      const left = max(1,Math.floor(cx-extent)), right = min(w-2,Math.ceil(cx+extent))
      for (let j=top;j<=bottom;j++) {
        const b = j-cy
        for (let i=left;i<=right;i++) {
          const a = i-cx, d = Math.sqrt(a*a+b*b)
          const z = (d-r)/spread
          if (abs(z)>=1) continue
          const direction = (a*nx+b*ny)/r
          const strength = direction > 0 ? direction : .58*direction
          const height = strength * pressure * (1-z*z)**2 * (1-5*z*z)
          const p = j*w+i
          current[p] += height
          last[p] += height*.72
        }
      }
    }
  }

  function draw(c: CanvasRenderingContext2D, fade: number) {
    // Light the slopes on either side of each crest in jade and deep ink.
    const pixels = light.data
    for (let i=w+1;i<current.length-w-1;i++) {
      const slope = current[i+w]-current[i-w]+.46*(current[i+1]-current[i-1])
      const bright = slope > 0
      const shine = min(1,max(0,(slope-.28)*1.15))
      const p = 4*i
      pixels[p] = bright ? 149 + 99*shine : 1
      pixels[p+1] = bright ? 224 + 24*shine : 18
      pixels[p+2] = bright ? 210 : 26
      pixels[p+3] = bright ? min(84,slope*77) + 44*shine : min(165,abs(slope)*104)
    }
    paint.putImageData(light,0,0)
    c.save()
    c.globalAlpha = fade
    c.drawImage(canvas,0,0,w*cell,h*cell*squash)
    c.restore()
  }
  function tap(x:number, y:number, strength:number) { press(x/cell,y/cell,strength) }
  return {advance,displace,draw,tap,cell}
}

type Wake = {
  x:number; y:number; radius:number
  vx:number; vy:number; time:number
}
type Pad = Wake & { el: Element }

// Taper the reflected strokes over the bow and along each shoulder.
// Use the filtered velocity so the highlight turns smoothly through a curve.
function bow(c:CanvasRenderingContext2D, wake:Wake, time:number) {
  const speed = hypot(wake.vx,wake.vy)
  const power = min(1,speed/max(230,wake.radius*5))*Math.exp(-(time-wake.time)/.055)
  if (power<.024) return
  const weight = min(1,wake.radius/45)
  c.save()
  c.translate(wake.x,wake.y*squash)
  c.scale(1,squash)
  c.rotate(Math.atan2(wake.vy,wake.vx))
  for (const side of [-1,1]) {
    for (let row=0;row<3;row++) {
      const r = wake.radius*(1+.085*row)+4
      const phase = time*3.4+side*1.3+row
      const start = row===0 ? -.025 : .25*row + .18*sin(phase)
      const span = 1.62-.19*row + .17*cos(phase)
      const length = wake.radius*power*(1.1-.3*row)
      c.beginPath()
      for (const edge of [-1,1]) {
        for (let j=0;j<=32;j++) {
          const t = edge===1 ? j/32 : 1-j/32
          const a = start+t*span
          const tail = max(0,(t-.63)/.37)**2
          const radius = r + weight*(sin(phase+5*t)*1.5 + edge*(2.05-row*.38)*sin(Math.PI*t))
          const x = radius*cos(a) - tail*length
          const y = radius*sin(a) + tail*length*.37
          c.lineTo(x,side*y)
        }
      }
      c.fillStyle = row ? '#b5e2cf' : '#fff6d8'
      c.globalAlpha = power**.65 * (.76-.18*row)
      c.fill()
    }
  }
  c.restore()
}

export function pondWakes(pond: HTMLElement) {
  let pads: Pad[] = []
  let touch: Wake | undefined
  let water: ReturnType<typeof surface> | undefined
  let lastTime = 0, lastWake = -Infinity
  let width = 0, height = 0
  let held = false

  function position(el: Element, pondRect: DOMRect) {
    const rect = el.getBoundingClientRect()
    return {x:rect.x+rect.width*.5-pondRect.x,y:(rect.y+rect.height*.65-pondRect.y)/squash}
  }
  function sync(time:number) {
    const rect = pond.getBoundingClientRect()
    if (width!==rect.width || height!==rect.height) {
      width = rect.width
      height = rect.height
      water = undefined
      touch = undefined
      // A resize can shift every pad at once without moving any water.
      for (const pad of pads) Object.assign(pad,position(pad.el,rect),{
        vx:0,vy:0,time,radius:pad.el.getBoundingClientRect().width*.41,
      })
    }
    if (water) {
      // Never accumulate simulation work while the window is minimized.
      if (time-lastTime>2.3 || time<lastTime) water=undefined
      else {
        lastTime = max(lastTime,time-.15)
        while (time-lastTime>=tick) {
          water.advance()
          lastTime += tick
        }
      }
    }
    return rect
  }
  function disturb(time:number) {
    if (!water) {
      water = surface(width,height)
      lastTime = time
    }
    lastWake = time
    return water
  }
  function track(wake:Wake, x:number, y:number, time:number) {
    const dx = x-wake.x, dy = y-wake.y, distance = hypot(dx,dy)
    const dt = max(wake===touch ? .001 : 1/144,min(.08,time-wake.time))
    const speed = min(distance/dt, wake.radius*16)
    const blend = 1-Math.exp(-dt/.055)
    wake.vx += ((distance ? dx*speed/distance : 0)-wake.vx)*blend
    wake.vy += ((distance ? dy*speed/distance : 0)-wake.vy)*blend
    if (distance>.04) {
      const force = min(1,speed/max(160,wake.radius*3))**.64
      disturb(time).displace(wake.x,wake.y,dx,dy,wake.radius,force,wake===touch)
    }
    wake.x=x
    wake.y=y
    wake.time=time
  }
  function beginPads(time:number) {
    const rect = sync(time)
    pads = Array.from(pond.querySelectorAll('.flower'),el => ({
      el,...position(el,rect),time,vx:0,vy:0,radius:el.getBoundingClientRect().width*.41,
    }))
    held = true
  }
  function press(x:number, y:number, time:number) {
    sync(time)
    const field = disturb(time)
    touch = { x,y:y/squash,time,vx:0,vy:0,radius:field.cell*7 }
    field.tap(touch.x,touch.y,7.8)
  }
  function drag(x:number, y:number, time:number) {
    if (touch) track(touch,x,y/squash,time)
  }
  function lift(time:number) {
    if (touch && time-touch.time<.15 && hypot(touch.vx,touch.vy)>20) {
      disturb(time).tap(touch.x,touch.y,-3.5)
    }
    touch = undefined
  }
  function draw(c: CanvasRenderingContext2D, time: number) {
    if (!water && !pads.length) return
    const rect = sync(time)
    for (const pad of pads) {
      if (!pad.el.isConnected || !pad.radius) continue
      const {x,y} = position(pad.el,rect)
      track(pad,x,y,time)
    }
    const age = time-lastWake
    if (age>2.3) water = undefined
    water?.draw(c,min(1,(2.3-age)*2))
    for (const pad of pads) bow(c,pad,time)
    if (touch) bow(c,touch,time)
    if (pads.length && !held && !pond.querySelector('.flowers[data-flow]') && age>.32) pads = []
  }

  function cancel() {
    if (held) pads = []
    held = false
    touch = undefined
  }
  return {beginPads,releasePads:() => {held=false},press,drag,lift,draw,cancel}
}
