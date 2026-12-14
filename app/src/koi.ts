import { paths, type Swim } from './swimming'

type Paint = CanvasRenderingContext2D
type Mark = readonly [number, number, number, number, string]

const ink = '#233336', silk = '#fff2ce', red = '#ed4b20', black = '#29373c'
const tau = Math.PI * 2
const { sin, cos } = Math

// The painted islands are attached to the spine, as are the fins and scales.
const markings: Mark[][] = [
  [
    [121, -11, 66, 58, red], [169, 29, 34, 25, red], [139, -19, 46, 38, '#f45924'],
    [285, 51, 68, 83, red], [343, -24, 79, 85, red], [382, 35, 34, 25, red],
    [330, 16, 54, 60, '#fc6025'], [404, -55, 45, 58, red], [431, 58, 14, 10, red],
    [517, -35, 56, 38, red], [547, 21, 58, 49, red], [545, 9, 37, 44, '#fb5724'],
    [676, -16, 34, 25, red], [700, 3, 21, 20, red],
  ],
  [
    [107, 11, 61, 55, '#f36020'], [168, 38, 43, 32, '#f36020'],
    [267, -49, 85, 53, black], [293, -5, 43, 33, black], [230, 41, 20, 26, black],
    [345, 48, 58, 56, '#fa6a1b'], [401, -8, 75, 55, '#fa6115'],
    [436, -46, 56, 42, black], [424, 63, 28, 18, black], [332, -38, 10, 14, black],
    [517, 14, 55, 29, black], [577, 45, 34, 53, black], [545, -42, 19, 18, black],
    [630, -18, 52, 28, '#fa6115'], [692, 2, 26, 22, black],
  ],
  [
    [130, 0, 67, 51, '#ec691a'], [265, -68, 66, 61, '#ec691a'],
    [340, 48, 113, 60, '#f57014'], [439, 9, 63, 76, '#fa7d19'],
    [536, -29, 79, 49, '#f37616'], [620, 14, 90, 49, '#ff901c'],
  ],
]

// Arc length runs from 0 at the mouth to 1000 at the tips of the caudal fin.
// Integrating tangent angles keeps the fish's length constant through a turn.
function spine(beat: number, bend: number[], kick: number) {
  const x = new Float32Array(103), y = new Float32Array(103)
  const dx = new Float32Array(103), dy = new Float32Array(103)
  for (let i = 0; i < x.length; i++) {
    const f = i / 100
    const k = Math.min(9, Math.floor(f*10))
    const tangent = bend[k] + (f*10-k)*(bend[k+1]-bend[k])
    const amplitude = .027 + .84 * f * f * kick
    const angle = tangent + amplitude * sin(beat - 6.5 * Math.max(.14, f))
    dx[i] = cos(angle)
    dy[i] = sin(angle)
    if (i) {
      x[i] = x[i - 1] + 5 * (dx[i] + dx[i - 1])
      y[i] = y[i - 1] + 5 * (dy[i] + dy[i - 1])
    }
  }
  return (along: number, across: number): [number, number] => {
    const i = Math.max(0, Math.min(101, Math.floor(along / 10)))
    const f = along / 10 - i
    return [
      x[i] - x[33] + f * (x[i + 1] - x[i]) - across * (dy[i] + f * (dy[i + 1] - dy[i])),
      y[i] - y[33] + f * (y[i + 1] - y[i]) + across * (dx[i] + f * (dx[i + 1] - dx[i])),
    ]
  }
}

type Spine = ReturnType<typeof spine>

function body(c: Paint, at: Spine) {
  c.beginPath()
  c.moveTo(...at(0, 0))
  c.bezierCurveTo(...at(1, -53), ...at(100, -70), ...at(183, -86))
  c.bezierCurveTo(...at(268, -103), ...at(353, -105), ...at(432, -90))
  c.bezierCurveTo(...at(559, -66), ...at(657, -32), ...at(725, -25))
  c.quadraticCurveTo(...at(753, -21), ...at(768, -24))
  c.quadraticCurveTo(...at(782, 0), ...at(768, 24))
  c.quadraticCurveTo(...at(753, 21), ...at(725, 25))
  c.bezierCurveTo(...at(657, 32), ...at(559, 66), ...at(432, 90))
  c.bezierCurveTo(...at(353, 105), ...at(268, 103), ...at(183, 86))
  c.bezierCurveTo(...at(100, 70), ...at(1, 53), ...at(0, 0))
  c.closePath()
}

function line(c: Paint, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function dot(c: Paint, at: Spine, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(...at(x, y), r, 0, tau)
  c.fillStyle = color
  c.fill()
}

function pigment(c: Paint, at: Spine, index: number) {
  let seed = index + 23
  const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647)
  for (const [x, y, rx, ry, color] of markings[index]) {
    c.beginPath()
    for (let i = 0; i <= 30; i++) {
      const a = tau * i / 30
      const radius = .83 + .25 * random() + .10 * sin(a * 4 + x)
      c.lineTo(...at(x + rx * radius * cos(a), y + ry * radius * sin(a)))
    }
    c.closePath()
    for (let i = 0; i < 8; i++) {
      const a = random() * tau
      const [px, py] = at(x + rx * .96 * cos(a), y + ry * .96 * sin(a))
      const r = random() * 7 + 3
      c.moveTo(px + r, py)
      c.arc(px, py, r, 0, tau)
    }
    c.fillStyle = color
    c.fill()
  }
  // Interlocking, irregular arcs. The second pass catches light along the back.
  for (let pass = 0; pass < 2; pass++) {
    c.beginPath()
    for (let i = 0; i < 31; i++) {
      const x = 218 + 17 * i
      const r = 19 - i * .25
      for (let j = -3; j < 4; j++) {
        const y = (j * 2 + i % 2) * r
        if (Math.abs(y) > 126 - i * 3 || (pass && (y < -30 || y > 42))) continue
        const u = x - pass * 4 + random() * 2
        c.moveTo(...at(u, y - r))
        c.quadraticCurveTo(...at(u + r * 1.84, y), ...at(u, y + r))
      }
    }
    line(c, pass ? '#fffbd357' : '#763b222f', pass ? 3.1 : 2.3)
  }
  for (const s of [-1, 1]) {
    // Submerged, cool edges to the warm, raised back.
    for (let j = 0; j < 3; j++) {
      const k = .53 + .15 * j
      c.beginPath()
      c.moveTo(...at(0, 6 * s))
      c.bezierCurveTo(...at(55, 56*s*k), ...at(174, 95*s*k), ...at(288, 97*s*k))
      c.bezierCurveTo(...at(458, 105*s*k), ...at(594, 52*s*k), ...at(762, 17*s*k))
      c.lineTo(...at(798, 126*s))
      c.lineTo(...at(-15, 156*s))
      c.fillStyle = s > 0 ? '#303e4524' : '#3d4d4f14'
      c.fill()
    }
  }
  c.beginPath()
  for (let i = 0; i < 88; i++) {
    const x = 90 + random() * 548
    const y = (random() - .6) * 96
    c.moveTo(...at(x, y))
    c.lineTo(...at(x + random() * 6, y - 1.2))
  }
  line(c, '#fff7c79c', 3.4)
}

function fins(c: Paint, at: Spine, beat: number, gold: boolean) {
  for (const s of [-1, 1]) {
    const reach = 103 + 14 * sin(beat - 2.8)
    c.beginPath()
    c.moveTo(...at(726, s * 19))
    c.bezierCurveTo(...at(805, s * 12), ...at(872, s * (reach + 14)), ...at(1007, s * reach))
    c.bezierCurveTo(...at(939, s * reach * .79), ...at(926, s * 10), ...at(859, -s * 4))
    c.lineTo(...at(740, -s * 6))
    c.fillStyle = gold ? '#ffc55dc9' : '#f8edced9'
    c.fill()
    line(c, '#243436a3', 3.6)
    c.beginPath()
    for (let j = 1; j <= 11; j++) {
      const f = j / 11
      c.moveTo(...at(760, 19*s*f))
      c.bezierCurveTo(...at(841, 28*s*f), ...at(865 + f * 37, s * f * reach * .9), ...at(856 + 141*f, (reach*f - 4)*s))
    }
    line(c, '#795d3a9e', 2)
    c.beginPath()
    c.moveTo(...at(755, 13*s))
    c.bezierCurveTo(...at(816, 16*s), ...at(889, s * (reach - 3)), ...at(961, s * (reach - 7)))
    line(c, '#fff7dba6', 6)
    // Paired pectoral and pelvic fins fold against the flanks between strokes.
    for (let j = 0; j < 2; j++) {
      const spread = .86 + .14 * sin(beat + .34*s + j)
      const base = j ? 508 : 198, size = j ? .65 : 1
      const fin = (x: number, y: number) => at(base + (x + y * (1 - spread) * .54) * size,
        s * ((j ? 49 : 66) + y * spread * size))
      c.beginPath()
      c.moveTo(...fin(0, 0))
      c.bezierCurveTo(...fin(31, 40), ...fin(42, 140), ...fin(164, 128))
      c.bezierCurveTo(...fin(164, 100), ...fin(152, 60), ...fin(107, 12))
      c.lineTo(...fin(91, -12))
      c.fillStyle = gold ? '#ffc04cca' : '#ffefc9cf'
      c.fill()
      line(c, '#253b3bb3', 4)
      c.beginPath()
      for (let k = 0; k < 10; k++) {
        const t = k / 10
        c.moveTo(...fin(11 + t*45, 4))
        c.bezierCurveTo(...fin(50 + t*35, 49), ...fin(59 + 69*t, 117 - 77*t), ...fin(157 - 20*t*t, 125 - 66*t))
      }
      line(c, '#62563b91', 2.2)
      c.beginPath()
      c.moveTo(...fin(10, 0))
      c.bezierCurveTo(...fin(40, 40), ...fin(51, 125), ...fin(154, 122))
      line(c, '#fff6d5be', 6)
    }
  }
}

function details(c: Paint, at: Spine, gold: boolean) {
  for (const s of [-1, 1]) {
    c.beginPath()
    c.moveTo(...at(159, 33*s))
    c.bezierCurveTo(...at(197, 28*s), ...at(227, 46*s), ...at(197, 84*s))
    c.quadraticCurveTo(...at(139, 83*s), ...at(93, 61*s))
    line(c, '#563924ab', 3.8)
    c.beginPath()
    c.moveTo(...at(171, 46*s))
    c.quadraticCurveTo(...at(195, 44*s), ...at(187, 71*s))
    line(c, '#fff3cabd', 5.2)
    c.beginPath()
    c.moveTo(...at(23, 37*s))
    c.quadraticCurveTo(...at(26, 67*s), ...at(93, 98*s))
    line(c, '#53342af0', 5)
    line(c, silk, 2.8)
    dot(c, at, 94, 60*s, 13, ink)
    dot(c, at, 93, 60*s, 9.6, '#eaba64')
    dot(c, at, 91, 60*s, 7.4, '#121a1c')
    dot(c, at, 88, 58*s, 3.3, '#fff7dd')
    dot(c, at, 51, 28*s, 4.3, '#805836')
  }
  c.beginPath()
  c.moveTo(...at(15, -27))
  c.quadraticCurveTo(...at(3, 0), ...at(15, 27))
  line(c, '#915032b5', 4)
  // A slim, folded dorsal with a broken highlight.
  c.beginPath()
  c.moveTo(...at(302, 0))
  c.bezierCurveTo(...at(332, -12), ...at(364, -8), ...at(434, -6))
  c.bezierCurveTo(...at(492, -5), ...at(572, -15), ...at(614, 2))
  c.bezierCurveTo(...at(551, 12), ...at(387, 20), ...at(302, 0))
  c.fillStyle = gold ? '#ffdf8b81' : '#fff2d477'
  c.fill()
  line(c, '#82442483', 3.1)
  c.beginPath()
  for (let i = 316; i < 578; i += 19) {
    c.moveTo(...at(i, -5))
    c.lineTo(...at(i + 27, 4))
  }
  line(c, '#fff7cfca', 3.8)
}

function wake(c: Paint, at: Spine, phase: number) {
  for (const s of [-1, 1]) {
    const offset = 12 * sin(phase * .5 + s * 2)
    c.beginPath()
    c.moveTo(...at(-38, s * 15))
    c.bezierCurveTo(...at(-35, 84*s), ...at(166, (110 + offset)*s), ...at(241, s*(176 + offset)))
    line(c, '#d2f1ce52', 3.4)
    c.beginPath()
    c.moveTo(...at(-56, s*37))
    c.quadraticCurveTo(...at(-29, 88*s), ...at(68, (120 + offset)*s))
    line(c, '#bcf7dd4a', 2.1)
    c.beginPath()
    c.moveTo(...at(304, s * (232 + offset)))
    c.bezierCurveTo(...at(417, s * (245 + offset)), ...at(428, s * 208), ...at(564, s * 186))
    line(c, '#aaf0d835', 3.2)
  }
}

function swim(c: Paint, index: number, state: Swim) {
  const { x,y,angle,length,bend,beat,kick } = state
  const at = spine(beat, bend, kick)
  const scale = length / 1000
  const gold = index === 2
  c.save()
  c.translate(x,y)
  c.scale(scale, scale)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.save()
  c.translate(26, 56)
  c.rotate(angle)
  body(c, at)
  c.fillStyle = '#07293338'
  c.fill()
  for (const width of [80, 48, 19]) line(c, '#08253012', width)
  c.restore()
  c.rotate(angle)
  wake(c, at, beat)
  fins(c, at, beat, gold)
  body(c, at)
  c.fillStyle = gold ? '#ffb433' : silk
  c.fill()
  line(c, '#223839cc', 4.5)
  c.save()
  c.clip()
  pigment(c, at, index)
  c.restore()
  details(c, at, gold)
  c.restore()
}

export function school(w: number, h: number) {
  const routes = paths(w,h)
  return (ctx: Paint, seconds: number) => routes.forEach((pose,i) => swim(ctx,i,pose(seconds)))
}
