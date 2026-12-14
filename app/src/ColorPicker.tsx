import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { X } from 'lucide-react'

type HSV = { h: number; s: number; v: number }
type Props = { color: string; change: (hex: string) => void; close: () => void }
const validHex = /^#?[\da-f]{6}$/i

function fromHex(hex: string, previous?: HSV): HSV {
  const [r,g,b] = [1,3,5].map(i => parseInt(hex.slice(i, i + 2), 16))
  const value = Math.max(r,g,b)
  const delta = value - Math.min(r,g,b)
  // Hue is undefined for neutral colors. Keep the last hue while adjusting brightness.
  const sector = value === r ? (g - b) / delta : value === g ? 2 + (b - r) / delta : 4 + (r - g) / delta
  return {
    h: delta ? (sector * 60 + 360) % 360 : previous?.h ?? 0,
    s: value ? delta / value * 100 : previous?.s ?? 0,
    v: value * 100 / 255,
  }
}

function toHex({ h, s, v }: HSV) {
  function channel(n: number) {
    const k = (n + h / 60) % 6
    const shade = 1 - s / 100 * Math.max(0, Math.min(k, 4 - k, 1))
    return Math.round(255 * v / 100 * shade).toString(16).padStart(2, '0')
  }
  return '#' + channel(5) + channel(3) + channel(1)
}

export default function ColorPicker({ color, change, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const hex = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(color.toUpperCase())
  const [hsv, setHSV] = useState(() => fromHex(color))
  const valid = validHex.test(text)

  // A second modal isolates pointer events, Escape and tab navigation from the idea form.
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    hex.current?.focus({ preventScroll: true })
    hex.current?.select()
    return () => el.close()
  }, [])

  function mix(update: Partial<HSV>) {
    const next = { ...hsv, ...update }
    const value = toHex(next)
    setHSV(next)
    setText(value.toUpperCase())
    change(value)
  }
  function type(value: string) {
    setText(value)
    if (!validHex.test(value)) return
    const normalized = '#' + value.replace('#', '').toLowerCase()
    setHSV(fromHex(normalized, hsv))
    change(normalized)
  }
  function pick(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    const percent = (n: number) => Math.max(0, Math.min(100, n * 100))
    mix({ s: percent((e.clientX - rect.left) / rect.width), v: percent((rect.bottom - e.clientY) / rect.height) })
  }

  return <dialog ref={dialog} aria-label="Custom flower color" className="color-picker"
    onCancel={e => { e.preventDefault(); e.stopPropagation(); close() }}
    onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) close() }}>
    <form onSubmit={e => { e.preventDefault(); if (valid) close() }}>
      <div className="color-heading">
        <h2>Custom color</h2>
        <button type="button" className="icon" aria-label="Close color picker" onClick={close}><X /></button>
      </div>
      <div className="color-plane" style={{ backgroundColor: 'hsl(' + hsv.h + ' 100% 50%)' }}
        onPointerDown={e => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e) }}>
        <input type="range" aria-label="Saturation" min={0} max={100} value={Math.round(hsv.s)}
          aria-valuetext={Math.round(hsv.s) + '%'} onChange={e => mix({ s: e.target.valueAsNumber })} />
        <input type="range" aria-label="Brightness" min={0} max={100} value={Math.round(hsv.v)}
          aria-valuetext={Math.round(hsv.v) + '%'} onChange={e => mix({ v: e.target.valueAsNumber })} />
        <span className="color-coordinate" aria-hidden="true">Saturation {Math.round(hsv.s)}%</span>
        <span className="color-coordinate" aria-hidden="true">Brightness {Math.round(hsv.v)}%</span>
        <i style={{ left: hsv.s + '%', bottom: hsv.v + '%', backgroundColor: color }} />
      </div>
      <input className="color-hue" type="range" min={0} max={360} aria-label="Hue" value={Math.round(hsv.h)}
        aria-valuetext={Math.round(hsv.h) + ' degrees'} onChange={e => mix({ h: e.target.valueAsNumber })} />
      <div className="color-entry">
        <label>
          <span style={{ backgroundColor: color }} />
          <input ref={hex} aria-label="Hex color" type="text" spellCheck={false} autoComplete="off"
            value={text} onChange={e => type(e.target.value)} aria-invalid={!valid}
            aria-describedby={valid ? undefined : 'hex-note'} />
        </label>
        <button type="submit" className="primary" disabled={!valid}>Done</button>
      </div>
      {!valid && <div id="hex-note" className="error">Use six hex digits, like #ED819B.</div>}
    </form>
  </dialog>
}
