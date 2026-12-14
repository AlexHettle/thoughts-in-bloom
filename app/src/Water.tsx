import { memo, useEffect, useRef } from 'react'
import { school } from './koi'
import { ripples } from './ripples'
import type { Phase } from './model'
import type { PondClock } from './pondClock'

type Paint = CanvasRenderingContext2D
const { cos, sin, PI } = Math
const tau = PI * 2
const frac = (n: number) => n - Math.floor(n)
const wind = (t: number, x: number) => .52 * sin(1.43*t - x*5) + .33*sin(.83*t - x*4) + .15*cos(2.5*t + x*7)

function ring(c: Paint, x: number, y: number, r: number, alpha: number, t: number) {
  c.save()
  c.translate(x, y)
  c.strokeStyle = '#eaf9db'
  for (let j = 0; j < 3; j++) {
    const radius = r * (1 - j*.15)
    c.globalAlpha = alpha * (j === 0 ? 1 : .55)
    c.lineWidth = j === 0 ? 1.2 : .8
    c.beginPath()
    const n = t*.28 + j
    c.ellipse(0, 0, radius, radius*.38, 0, n, n+1.94)
    c.moveTo(radius*cos(n+3.04), radius*.38*sin(n+3.04))
    c.ellipse(0, 0, radius, radius*.38, 0, n+3.04, n+5.69)
    c.stroke()
  }
  c.restore()
}

// Broken horizontal strokes catch the reflected light. A moving current
// splits the lower rim of the reflection into small, fading highlights.
function reflection(c: Paint, w: number, h: number, t: number, phase: Phase) {
  if (phase === 'day') return
  const night = phase === 'night'
  const noon = phase === 'noon'
  const dawn = phase === 'dawn'
  const x = w * (dawn ? .23 : .306), y = h * (noon ? -.02 : night ? .124 : .094)
  const r = Math.min(w*.032, h*.053)
  const glow = night ? '#cbeaff' : dawn ? '#ffd8a8' : noon ? '#ffefad' : '#ff9d55'
  c.save()
  c.translate(x, y)
  c.globalCompositeOperation = 'lighter'
  const halo = c.createRadialGradient(0,0,0,0,0,r*5.5)
  halo.addColorStop(0, glow+'45')
  halo.addColorStop(.32, glow+'1c')
  halo.addColorStop(1, glow+'00')
  c.fillStyle = halo
  c.fillRect(-6*r,-6*r,12*r,12*r)
  c.fillStyle = glow
  if (!noon) {
    for (let i=-30; i<=30; i++) {
      const u = i/30
      const span = r*Math.sqrt(1-u*u)
      const shift = (1+u)**2*(cos(i*.85+t*1.55) + .4*sin(t+i*4.2))
      c.globalAlpha = (night ? .52 : .28) * (1 - .33*u) * (.93 + .07*sin(t+i))
      if (u>.35 && sin(i*3.31 + t*1.26) > .5) c.globalAlpha *= .34
      c.fillRect(-span+shift,r*u,span*2,r/30+.2)
    }
  }
  for (let i=0;i<48;i++) {
    const u = frac(i*.784)
    const top = (noon ? .58 : .86) + u * 3.1
    const left = (frac(i*.6581)-.5) * (1+top*.84)
    c.globalAlpha = (1-u)*(.19+.17*sin(i*1.39+t*1.7))
    c.fillRect(left*r+wind(t,i)*7,top*r+3*cos(t+.67*i),r*(.1+.66*frac(i*.423)),.9+frac(i*.35))
  }
  c.restore()
}

function surface(c: Paint, w: number, h: number, t: number, phase: Phase) {
  const scale = Math.max(.68, Math.min(w / 1500, h / 840))
  for (let i = 0; i < 13; i++) {
    const clock = t * .09 + i * .58
    const u = frac(clock)
    if (u > .64) continue
    const seed = 28.4*i + Math.floor(clock)*21.7
    const x = w*frac(.775 + seed*1.179)
    const y = h*frac(.436 + seed*.688)
    ring(c, x, y, (5 + 143*u)*scale, .27 * sin(u * PI/.64)**1.6, t + i)
  }
  c.save()
  c.lineCap = 'round'
  for (let i = 0; i < 22; i++) {
    const a = frac(i*.734 + t*.003)
    const gust = wind(t, a)
    const x = a * (w + 450) - 300 + 18*gust
    const y = frac(i*.4257 + .14)*h + 6*sin(t*.65 + i*4)
    const length = (100 + 180*frac(i*.851))*scale
    const glint = .08 + .08 * sin(t*.87 + i*2.49)
    for (let j = 0; j < 3; j++) {
      const shift = j*5 + j*j
      const light = c.createLinearGradient(x,y,x+length,y)
      light.addColorStop(0, '#ceffef00')
      light.addColorStop(.45, '#ceffef')
      light.addColorStop(1, '#ceffef00')
      c.strokeStyle = light
      c.globalAlpha = glint * (1 - .24*j)
      c.lineWidth = 1.3
      c.beginPath()
      c.moveTo(x + j*10, y+shift)
      c.bezierCurveTo(x+length*.4, y-22+8*gust+shift, x+length*.67, y+12+shift*1.4, x+length, y-10+shift)
      c.stroke()
    }
  }
  c.restore()
  // Cherry petals turn slowly in the same current that rocks the lotus leaves.
  for (let i = 0; i < 20; i++) {
    const x = frac(.05 + i*.61803 + .0028*t)
    const gust = wind(t, x)
    const y = frac(.82 + i*.4191 + i*i*.071 + t*.0014)
    c.save()
    c.translate(w*x + gust*11, h*y + 7*cos(t*.51+i))
    c.rotate(i*3.81 + .13*t + gust*.27)
    const size = (.53 + .54*frac(i*.741))*scale
    c.scale(size, size)
    const clear = Math.max(0,Math.min(1, (Math.hypot((x-.5)*w/200, (y-.57)*h/128)-1)*3))
    c.globalAlpha = Math.min(1, x*25, (1-x)*25, y*25, (1-y)*25)*.93*clear
    c.fillStyle = i%3 === 0 ? '#f7b397' : '#ffcebe'
    c.beginPath()
    c.moveTo(-12,0)
    c.bezierCurveTo(-1,-7,7,-7,10,-2)
    c.lineTo(7,0)
    c.quadraticCurveTo(10,1,9,3)
    c.quadraticCurveTo(1,8,-12,0)
    c.fill()
    c.strokeStyle = '#b657404d'
    c.beginPath()
    c.moveTo(-10,0)
    c.quadraticCurveTo(2,2,6,-1)
    c.stroke()
    c.restore()
  }
  if (phase === 'night' || phase === 'dusk') {
    c.save()
    c.fillStyle = '#ffeba9'
    c.shadowColor = '#fdb044'
    c.shadowBlur = 8
    for (let i = 0; i < 44; i++) {
      c.globalAlpha = (.37 + .35 * sin(i*13.3 + t*.93)) * (phase === 'night' ? 1 : .66)
      c.beginPath()
      c.arc(frac(.1 + i*.617)*w + 16*cos(t*.38+i), frac(i*i*.411)*h + 12*sin(t*.43+i), i%3 ? 1.1 : 1.8, 0, tau)
      c.fill()
    }
    c.restore()
  }
}

export default memo(function Water({ clock, motion, phase }: { clock: PondClock; motion: boolean; phase: Phase }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const parent = canvas.closest<HTMLElement>('.pond')!
    const ctx = canvas.getContext('2d')!
    let frame = 0, w = 0, h = 0, prev = 0
    let drawKoi: ReturnType<typeof school>
    const trail = motion ? ripples(parent,clock) : null
    function paint() {
      if (!w || !h) return
      const t = clock.seconds()
      ctx.clearRect(0, 0, w, h)
      reflection(ctx, w, h, t, phase)
      drawKoi(ctx, t)
      surface(ctx, w, h, t, phase)
      trail?.draw(ctx,t)
      parent.querySelectorAll<HTMLElement>('.breeze').forEach((el, i) => {
        const x = Number(el.dataset.x || .5)
        const gust = motion ? wind(t, x) : 0
        el.style.transform = 'translate3d('+ (gust*4) +'px,'+ (motion ? 2.7*sin(t*1.14+i*4.1) : 0) +'px,0) rotate('+ (gust*2.8) +'deg)'
      })
    }
    function tick(now: number) {
      frame = requestAnimationFrame(tick)
      if (now - prev < 15) return
      prev = now
      paint()
    }
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio, 2)
      w = canvas.clientWidth
      h = canvas.clientHeight
      if (w && h) drawKoi = school(w,h)
      canvas.width = w*dpr
      canvas.height = h*dpr
      ctx.setTransform(dpr,0,0,dpr,0,0)
      paint()
    })
    ro.observe(canvas)
    if (motion) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      trail?.dispose()
    }
  }, [clock, motion, phase])
  return <canvas ref={ref} className="water" aria-hidden="true" />
})
