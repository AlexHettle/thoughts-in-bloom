type Point = [number, number]
type Route = { length: number; controls: Point[] }

export const loopSeconds = 120
const tau = Math.PI*2
const { sin, cos, hypot, floor } = Math

// Distinct closed cubic B-splines in pond coordinates. A loop includes two
// different excursions, so the return journey doesn't retrace the first.
const routes: Route[] = [
  {
    length:.174,
    controls:[
      [.20,.257],[.325,.074],[.434,.092],[.535,.278],[.672,.222],
      [.797,.43],[.907,.48],[.839,.711],[.705,.916],[.529,.914],
      [.412,.898],[.28,.78],[.202,.563],[.105,.35],[.241,.188],
      [.384,.100],[.479,.161],[.596,.233],[.712,.417],[.84,.441],
      [.866,.659],[.734,.81],[.627,.953],[.474,.899],[.30,.76],
      [.258,.556],[.135,.441],
    ],
  },
  {
    length:.157,
    controls:[
      [.836,.642],[.712,.787],[.63,.907],[.422,.854],[.342,.751],
      [.179,.566],[.145,.52],[.163,.296],[.225,.148],[.372,.118],
      [.523,.267],[.68,.251],[.874,.435],[.903,.624],[.751,.809],
      [.554,.844],[.403,.923],[.305,.758],[.158,.493],[.115,.325],
      [.278,.142],[.456,.196],[.584,.235],[.818,.346],[.944,.526],
    ],
  },
  {
    length:.119,
    controls:[
      [.69,.328],[.625,.211],[.52,.24],[.374,.244],[.206,.249],
      [.276,.39],[.299,.621],[.355,.79],[.493,.854],[.687,.711],
      [.83,.72],[.866,.529],[.72,.425],[.687,.221],[.574,.271],
      [.453,.198],[.358,.292],[.173,.246],[.23,.444],[.313,.536],
      [.298,.738],[.429,.856],[.592,.798],[.68,.714],[.821,.717],
      [.812,.55],[.709,.476],
    ],
  },
]

function spline(points: Point[], i: number, f: number): Point {
  const size = points.length
  const a = points[(i+size-1)%size], b = points[i], c = points[(i+1)%size], d = points[(i+2)%size]
  function coord(j: 0 | 1) {
    return (a[j]*(1-f)**3 + b[j]*(4-6*f*f+3*f**3) + c[j]*(1+3*f+3*f*f-3*f**3) + d[j]*f**3)/6
  }
  return [coord(0),coord(1)]
}

const wrap = (t: number, period: number) => t - period*floor(t/period)

// The reference distance fixes phase when the panel resizes. Screen distance
// measures how far back along that same route each vertebra should follow.
function chart(route: Route, w: number, h: number) {
  const points: Point[] = []
  const reference = [0], pixels = [0]
  const n = route.controls.length*32
  for (let i=0; i<=n; i++) {
    const [x,y] = spline(route.controls, floor(i/32)%route.controls.length, i%32/32)
    points.push([x*w,y*h])
    if (!i) continue
    const dx = x*w-points[i-1][0], dy = y*h-points[i-1][1]
    reference.push(reference[i-1] + hypot(dx/w*1.68,dy/h))
    pixels.push(pixels[i-1] + hypot(dx,dy))
  }
  function lookup(s: number, dist: number[]) {
    let lo=0, hi=n
    while (hi-lo>1) {
      const i = (lo+hi)>>1
      if (dist[i]<=s) lo=i
      else hi=i
    }
    return lo + (s-dist[lo])/(dist[hi]-dist[lo])
  }
  function at(s: number): Point {
    const index = lookup(wrap(s,pixels[n]),pixels)
    const i = Math.min(n-1,floor(index))
    return [0,1].map(j=>points[i][j]+(points[i+1][j]-points[i][j])*(index-i)) as Point
  }
  function traveled(fraction: number) {
    const index = lookup(wrap(fraction,1)*reference[n],reference)
    const i = Math.min(n-1,floor(index))
    return pixels[i]+(pixels[i+1]-pixels[i])*(index-i)
  }
  return {at,traveled}
}

export function paths(w: number, h: number) {
  return routes.map((route,index) => {
    const {at,traveled} = chart(route,w,h)
    const length = route.length * Math.min(Math.max(w,Math.min(h,w*1.48)), h*2.14)
    const stride = [12,15,18][index]
    const phase = [1.2,3.9,5.3][index]
    return (seconds: number) => {
      const f = (seconds%loopSeconds)/loopSeconds, t = f*tau
      const coast = stride*t+phase
      // The derivative stays positive: a burst of strokes, then a slower glide.
      const u = f + .017*(sin(2*t+phase)-sin(phase))
        + .006*(sin(6*t+2*phase)-sin(2*phase)) + .002*(sin(coast)-sin(phase))
      const s = traveled(u)
      const [x,y] = at(s)
      const kick = .61+.21*cos(coast+.8)+.12*cos(6*t+2*phase+.4)
      const beat = t*[46,50,54][index]+phase+.41*sin(coast)+.48*sin(t*6+phase*2)
      const backwards = (along: number) => {
        const d = s + (.33-along)*length
        const [ax,ay] = at(d+.16*length), [bx,by] = at(d-.16*length)
        return Math.atan2(by-ay,bx-ax)
      }
      const angle = backwards(.26)
      const bend = [0,0]
      let last = angle
      for (let j=2; j<=10; j++) {
        const next = backwards(.1*j+.08)
        const turn = Math.atan2(sin(next-last),cos(next-last))
        const relative = bend[j-1]+Math.max(-.19,Math.min(.19,turn))
        bend.push(relative)
        last = next
      }
      return { x,y,angle,length,bend,beat,kick }
    }
  })
}
export type Swim = ReturnType<ReturnType<typeof paths>[number]>
