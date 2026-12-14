import { pondWakes } from './pondWakes'
import type { PondClock } from './pondClock'

export function ripples(pond: HTMLElement, clock: PondClock) {
  const wakes = pondWakes(pond)
  let drag: { id:number; water?:DOMRect } | null = null

  function down(e: PointerEvent) {
    if (drag || !e.isPrimary || e.button !== 0) return
    const target = e.target as Element
    if (target.closest('.flower')) {
      drag = {id:e.pointerId}
      wakes.beginPads(clock.seconds())
    } else if (!target.closest('button, input, .pond-tools, .page-controls')) {
      const water = pond.getBoundingClientRect()
      drag = {id:e.pointerId,water}
      pond.setPointerCapture(e.pointerId)
      wakes.press(e.clientX-water.x,e.clientY-water.y,clock.seconds())
    }
  }
  function move(e: PointerEvent) {
    if (!drag?.water || drag.id !== e.pointerId) return
    wakes.drag(e.clientX-drag.water.x,e.clientY-drag.water.y,clock.seconds())
  }
  function up(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return
    if (drag.water) wakes.lift(clock.seconds())
    else wakes.releasePads()
    drag = null
  }
  function clear() {
    if (drag) wakes.cancel()
    drag = null
  }
  function cancel(e: PointerEvent) {
    if (drag?.id === e.pointerId) clear()
  }
  pond.addEventListener('pointerdown',down)
  pond.addEventListener('pointermove',move)
  pond.addEventListener('pointerup',up)
  pond.addEventListener('pointercancel',cancel)
  pond.addEventListener('lostpointercapture',cancel)
  window.addEventListener('blur',clear)
  return {
    draw:wakes.draw,
    dispose() {
      pond.removeEventListener('pointerdown',down)
      pond.removeEventListener('pointermove',move)
      pond.removeEventListener('pointerup',up)
      pond.removeEventListener('pointercancel',cancel)
      pond.removeEventListener('lostpointercapture',cancel)
      window.removeEventListener('blur',clear)
    },
  }
}
