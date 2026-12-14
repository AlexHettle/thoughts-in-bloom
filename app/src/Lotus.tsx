import { memo, useId } from 'react'

type LotusProps = { color: string; stage: number; hero?: boolean; className?: string; seed?: string }

// Sample by feature, not by draw order. Opening another layer of petals
// leaves the earlier petals, the lean and both pads unchanged.
function variation(seed?: string) {
  if (!seed) return () => 0
  let hash = 2166136261
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619)
  return (feature: number) => {
    let n = hash ^ feature
    n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
    n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
    return (n ^ (n >>> 16)) / 2147483648
  }
}

// Each pair of Bézier curves shares a root and a tip. Keeping the control
// points for both edges also lets the engraved lines follow each petal.
type Petal = [number, number, number, number, number, number, number, number, number, number, number, number]

const bud: Petal[] = [
  [126,118, 99,79, 121,61, 124,37, 128,58, 163,80],
  [130,124, 90,111, 107,67, 119,50, 122,76, 151,79],
  [122,123, 155,122, 164,86, 138,54, 140,82, 112,83],
  [132,126, 112,120, 97,99, 107,77, 111,91, 142,95],
  [124,125, 144,121, 152,107, 150,85, 144,99, 125,96],
]

const unfurling: Petal[] = [
  [128,112, 111,75, 124,53, 132,32, 137,54, 160,80],
  [128,121, 100,111, 99,63, 108,39, 114,57, 145,70],
  [129,117, 118,75, 148,60, 153,45, 156,59, 165,96],
  [124,119, 93,112, 87,83, 81,60, 103,70, 128,75],
  [124,117, 147,119, 169,102, 175,57, 159,71, 116,85],
  [134,122, 106,119, 100,101, 101,73, 109,87, 143,93],
  [122,123, 150,120, 157,105, 158,81, 150,97, 125,84],
  [127,126, 115,121, 108,112, 124,90, 133,104, 144,115],
]

const outer: Petal[] = [
  [126,101, 81,86, 104,60, 83,33, 116,39, 126,62],
  [132,104, 117,51, 161,56, 166,31, 182,58, 163,94],
  [120,108, 64,108, 71,68, 51,53, 92,51, 118,57],
  [139,104, 140,56, 189,66, 204,48, 202,83, 178,105],
  [123,108, 64,124, 60,97, 32,81, 65,82, 80,60],
  [139,111, 187,123, 201,91, 225,78, 204,84, 167,62],
]

const middle: Petal[] = [
  [127,102, 89,64, 128,45, 124,17, 148,38, 157,79],
  [119,104, 77,93, 96,63, 71,45, 91,50, 122,48],
  [136,102, 126,62, 169,57, 187,41, 178,63, 187,95],
  [119,105, 86,115, 64,87, 51,68, 69,77, 103,55],
  [133,107, 174,109, 189,85, 205,62, 183,75, 156,55],
]

const inner: Petal[] = [
  [128,104, 98,91, 103,58, 100,38, 120,55, 142,45],
  [130,100, 116,64, 155,53, 150,36, 170,58, 152,92],
  [128,105, 93,83, 125,64, 125,49, 144,67, 154,85],
  [121,105, 86,103, 99,76, 78,61, 103,63, 125,70],
  [133,106, 132,62, 155,78, 171,58, 177,81, 159,97],
  [125,109, 100,112, 87,93, 73,84, 95,85, 109,69],
  [132,109, 151,109, 169,94, 181,81, 163,86, 147,69],
]

const spreading: Petal[] = [
  [128,107, 94,124, 76,114, 48,108, 71,104, 86,86],
  [126,109, 155,125, 180,112, 210,106, 190,105, 166,84],
  [126,111, 113,136, 78,120, 70,131, 79,114, 94,102],
  [132,112, 148,141, 167,127, 186,129, 166,117, 161,103],
  [128,112, 107,116, 111,135, 128,143, 133,134, 153,120],
]

const front: Petal[] = [
  [134,111, 103,128, 87,104, 66,96, 89,97, 95,78],
  [124,111, 151,121, 186,106, 191,90, 165,102, 151,74],
  [129,113, 99,123, 103,105, 85,97, 103,99, 121,91],
  [129,113, 152,122, 169,103, 171,99, 159,104, 140,85],
  [128,104, 105,96, 99,120, 87,120, 110,132, 127,123],
  [127,105, 146,96, 155,119, 169,118, 149,132, 126,121],
  [129,103, 112,99, 116,126, 109,129, 139,136, 154,103],
]

const cup: Petal[] = [
  [129,117, 94,124, 82,97, 68,79, 87,90, 106,77],
  [126,116, 154,128, 178,96, 190,76, 167,89, 145,76],
  [132,118, 113,126, 90,110, 84,93, 102,103, 115,88],
  [122,120, 147,126, 166,106, 173,93, 153,102, 142,84],
  [126,124, 112,119, 112,106, 127,95, 141,105, 144,120],
]

function mix(from: string, to: string, t: number) {
  const a = parseInt(from.slice(1), 16)
  const b = parseInt(to.slice(1), 16)
  const channels = [16, 8, 0].map(shift =>
    Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t))
  return `rgb(${channels.join(',')})`
}

function petal(shape: Petal, id: string, palette: string, vary: ReturnType<typeof variation>) {
  const [x,y, a,b, cx,cy, tx,ty, ex,ey, g,h] = shape
  const key = `${id}-${tx}-${ty}`
  const index = (tx * 256 + ty) * 8
  // Bend the upper half of each petal, keeping its base attached to the pod.
  const reach = vary(index) * .055
  const bend = vary(index+1) * .085
  const dx = Math.round((tx-x) * reach - (ty-y) * bend)
  const dy = Math.round((ty-y) * reach + (tx-x) * bend)
  const width = vary(index+2) * .105
  const u = tx + dx, v = ty + dy
  const c = cx + Math.round(.66 * dx + (cx-ex) * width)
  const d = cy + Math.round(.66 * dy + (cy-ey) * width)
  const e = ex + Math.round(.66 * dx - (cx-ex) * width)
  const f = ey + Math.round(.66 * dy - (cy-ey) * width)
  const fold = .48 + .08 * vary(index+3)
  const line = (t: number) => `C${a+(g-a)*t} ${b+(h-b)*t} ${c+(e-c)*t} ${d+(f-d)*t} ${u} ${v}`
  const edge = `M${x} ${y}C${a} ${b} ${c} ${d} ${u} ${v}C${e} ${f} ${g} ${h} ${x} ${y}Z`
  const veins = (positions: number[]) => positions.map(t => `M${x} ${y}${line(t)}`).join('')
  return (
    <g key={key} strokeLinejoin="round">
      <linearGradient id={key} href={`#${id}-${palette}`} gradientUnits="userSpaceOnUse" x1={x} y1={y} x2={u} y2={v} />
      <path d={edge} strokeWidth="1.05" fill={`url(#${key})`} />
      <path d={`M${x} ${y}${line(fold)}C${e} ${f} ${g} ${h} ${x} ${y}Z`}
        stroke="none" fill="#fff5de" opacity={.25 + .09 * vary(index+4)} />
      <path d={veins([.07, .18, fold, .82])} strokeWidth=".6" opacity=".4" fill="none" />
      <path d={veins([fold+.05, .92])} strokeWidth="1" stroke="#fffcec" opacity=".65" fill="none" />
      <path d={edge} fill={`url(#${id}-grain)`} stroke="none" opacity=".5" />
    </g>
  )
}

// Long stamens follow an ellipse around the gold seed pod.
function pollen() {
  return (
    <g stroke="#905019">
      <ellipse cx="128" cy="97" rx="23" ry="10" fill="#9d5323" />
      {Array.from({ length: 26 }, (_, i) => {
        const angle = (i * 2 * Math.PI) / 26
        const x = Math.cos(angle) * (22 + (i % 3) * 2)
        const y = Math.sin(angle) * 10 - 6 - (i * 7 % 6)
        return (
          <g key={i} transform="translate(128 98)">
            <path d={`M${x / 2} 0Q${x} ${y / 3 + 5} ${x} ${y}`} fill="none" stroke="#ffc955" strokeWidth="2.7" />
            <ellipse cx={x} cy={y} rx="1.6" ry="2.1" fill="#ffe687" strokeWidth=".9" />
          </g>
        )
      })}
      <path d="M116 90Q121 83 140 88L136 98Q126 104 119 97Z" fill="#de941f" />
      <ellipse cx="128" cy="89" rx="12" ry="6" fill="#ffe58a" />
      <path d="M120 89h.5m3-3h1m.5 5h.5m3-3h1m3 2.5h.6m1-3h.6" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M111 93h1m2 3h2m2 2h1m2-2h1m3 1h1m3 2h1m2-2h1m4-3h1m2 2h1m2-2h1" stroke="#fbcc51" strokeWidth="4.1" strokeLinecap="round"/>
    </g>
  )
}

const leaf = 'M-86 0Q-88-14-68-23Q-61-26-55-27Q-43-35-23-34Q-7-39 9-35Q21-37 35-33Q48-34 60-27Q86-21 85-3Q93 8 72 18Q62 22 48 25L2 0L20 34Q4 39-17 35Q-42 35-53 28Q-74 25-76 17Q-86 13-86 0Z'

function pad(id: string) {
  return (
    <g id={`${id}-pad`}>
      <path d={leaf} transform="translate(2 4)" fill="#173a31" />
      <path d={leaf} stroke="#172f28" strokeWidth="1.7" fill={`url(#${id}-green)`} />
      <g fill="none" strokeLinecap="round">
        <path d="M-85 1Q-86-19-55-26Q-41-34-23-33M-76 16Q-72 24-53 27Q-38 35-19 34M-12 35Q4 38 18 33L2 2L49 24Q69 21 78 14M85 2Q85-17 64-23" stroke="#d4c276" strokeWidth="1.2" />
        <path d="M-20 31Q-34 32-51 25M3 31l10-1M-82-5Q-75-18-58-20M45 18Q68 16 79 9" stroke="#e8db7f" strokeWidth=".8" />
      </g>
      <g transform="scale(1 .42)">
        {Array.from({ length: 16 }, (_, i) =>
          <g key={i} transform={`rotate(${82 + i * 19})`}>
            <path d="M0 0Q54-7 82 0Q53-3 0 2Z M33-2Q53-5 68-11Q50-2 32 0 M59-1Q69 2 76 9Q67 3 57 1" fill="#254432" opacity=".84" />
            <path d="M0 2Q42-3 79 1Q50-5 0 0" fill="#e4de91" opacity=".75" />
          </g>
        )}
      </g>
      <path d={leaf} fill={`url(#${id}-grain)`} />
      <g fill="#395d3a" stroke="#c7cc6c">
        <ellipse cx="-39" cy="20" rx="5.3" ry="3.2" />
        <ellipse cx="-49" cy="18" rx="2" ry="1.3" />
        <ellipse cx="64" cy="8" rx="3.7" ry="2.4" />
      </g>
      <path d="M-42 19l2-1M62 7h1" stroke="#fdf6d9" strokeWidth="2.2" strokeLinecap="round" />
    </g>
  )
}

function Lotus({ color, stage, hero, className, seed }: LotusProps) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const step = hero ? 4 : Math.min(4, Math.max(0, Math.round(stage)))
  const varied = !hero && !!seed
  const vary = variation(varied ? seed : undefined)
  const petals = (layer: Petal[], palette = 'silk') => layer.map(shape => petal(shape, id, palette, vary))
  const spread = 1 + .068 * vary(1)
  const direction = vary(2) > 0 ? -1 : 1
  const bloom = varied
    ? `translate(128 122) rotate(${6 * vary(3)}) scale(${direction * spread} ${1 + .038 * vary(4)}) translate(-128 -122)`
    : undefined
  const side = vary(5) > 0 ? -1 : 1
  const smallPad = varied
    ? `translate(${128-side*(52+6*vary(6))} ${100+9*vary(7)}) rotate(${side*(-13+13*vary(8))}) scale(${-side*(.6+.09*vary(9))} ${.73+.1*vary(10)})`
    : 'translate(76 100) rotate(-13) scale(-.6 .73)'
  const mainPad = varied
    ? `translate(${128+side*(11+4*vary(11))} 126) rotate(${side*(-3+10*vary(12))}) scale(${side*(1+.055*vary(13))} ${1+.065*vary(14)})`
    : 'translate(139 126) rotate(-3)'
  const ink = mix(color, '#311627', .66)
  const tint = mix(color, '#fff8df', .65)
  const shadow = mix(color, '#612731', .33)

  return (
    <svg viewBox="0 0 256 198" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-silk`}>
          <stop stopColor={shadow} />
          <stop offset=".28" stopColor={tint} />
          <stop offset=".54" stopColor="#fff6e7" />
          <stop offset=".8" stopColor={color} />
          <stop offset="1" stopColor={shadow} />
        </linearGradient>
        <linearGradient id={`${id}-blush`}>
          <stop stopColor={color} />
          <stop offset=".36" stopColor={tint} />
          <stop offset=".76" stopColor={color} />
          <stop offset="1" stopColor={shadow} />
        </linearGradient>
        <linearGradient id={`${id}-green`} x2=".17" y2="1">
          <stop stopColor="#aca761" />
          <stop offset=".53" stopColor="#778f5e" />
          <stop offset=".78" stopColor="#638060" />
          <stop offset="1" stopColor="#a39a4e" />
        </linearGradient>
        <pattern id={`${id}-grain`} width="17" height="21" patternUnits="userSpaceOnUse">
          <path d="M0 8h1m7 4l2-1M4 5h1m8 14l1 1M5 14h1M13 2h2" stroke="#122e25" strokeWidth=".9" opacity=".43" />
          <path d="M6 18l3-1m5-11h1m-4 4h2M3 11h2M5 2l2 .5" stroke="#f8eba6" opacity=".55" />
        </pattern>
        {pad(id)}
      </defs>
      <ellipse cx="130" cy="133" rx="99" ry="35" fill="#001821" opacity=".32" />
      <g fill="none" stroke="#f3e8c2" strokeLinecap="round" opacity={hero ? .72 : .43}>
        <path d="M33 103C11 107 5 118 32 123M11 132Q0 138 24 147M36 151C84 174 214 175 237 138M205 102Q255 111 224 125" strokeWidth="1.5" />
        <path d="M16 126Q5 119 13 115M40 155C113 184 256 166 237 128M209 106Q230 110 231 114M142 178Q189 177 213 165" />
        {hero && <path d="M112 181Q34 178 16 154M157 185Q206 180 220 168M232 162Q252 148 245 137M94 187Q116 189 127 187M7 113Q31 96 63 96" strokeWidth="1.2" />}
      </g>
      <use href={`#${id}-pad`} transform={smallPad} />
      <use href={`#${id}-pad`} transform={mainPad} />
      <ellipse cx="124" cy="125" rx={25 + 8 * step} ry="14" fill="#032b22" opacity=".4" />
      <path d="M122 133Q121 116 114 103L140 99Q127 114 130 132Z" fill="#8d9c40" stroke="#273d28" strokeWidth="1.5" />
      <g stroke={ink} transform={bloom}>
        {step === 0 && petals(bud, 'blush')}
        {step === 1 && petals(unfurling, 'blush')}
        {step === 4 && petals(outer, 'blush')}
        {step >= 2 && petals(step === 2 ? middle.slice(0, 3) : middle)}
        {step >= 2 && petals(inner)}
        {step >= 2 && pollen()}
        {step === 4 && petals(spreading, 'blush')}
        {step >= 2 && petals(step === 2 ? cup : front, 'blush')}
      </g>
      {step < 2 && (
        <g fill={`url(#${id}-green)`} stroke="#2a4325" strokeWidth="1.4" transform={bloom}>
          <path d="M128 127Q106 127 98 94Q110 112 128 117ZM126 126Q144 123 154 99Q147 111 128 115Z" />
          <path d="M127 129Q115 122 124 103Q139 118 127 129Z" />
          <path d="M127 123L125 110M112 117L106 109" fill="none" stroke="#dbda81" />
        </g>
      )}
    </svg>
  )
}

export default memo(Lotus)
