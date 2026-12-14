import { useLayoutEffect, useRef, useState } from 'react'
import type { Position } from './model'
import coverage from './open-water.png?inline'

// The renderer and hit testing use the same coverage map. Inline the map so
// the desktop app's file URL never needs a cross-origin CSS mask request.
export const pondMask = 'url("' + coverage + '")'
const cols = 320, rows = 180
const stencil = new Image()
stencil.src = coverage
const pixels = stencil.decode().then(() => {
  const sample = document.createElement('canvas')
  sample.width = cols
  sample.height = rows
  const paint = sample.getContext('2d')!
  paint.imageSmoothingQuality = 'high'
  paint.drawImage(stencil, 0, 0, cols, rows)
  return paint.getImageData(0,0,cols,rows).data
})

function layout(bed: HTMLElement, alpha: Uint8ClampedArray) {
  const plane = bed.parentElement!
  const full = plane.getBoundingClientRect(), inner = bed.getBoundingClientRect()
  const x0 = inner.x-full.x, y0 = inner.y-full.y
  const size = (bed.firstElementChild as HTMLElement).offsetWidth
  const width = Math.max(full.width, Math.min(1.45*full.width, 1.36*full.height))
  const water = (x: number, y: number) => {
    const col = Math.floor((x + (width-full.width)/2) * cols/width)
    const row = Math.floor(y*rows/full.height)
    return alpha[(row*cols+col)*4+3] > 210
  }
  function clear(p: Position) {
    const x = x0+p.x*inner.width, y = y0+p.y*inner.height
    // Leave room for the bloom, a little motion and the title below it.
    for (const i of [-1,0,1]) {
      if (!water(x+i*.3*size, y-.18*size) || !water(x+i*.35*size,y+.1*size) ||
          !water(x+i*.42*size, y+.39*size+15)) return false
    }
    return true
  }
  return {width:inner.width, height:inner.height, size, clear}
}

export function useFlowerPlacement(many: boolean) {
  const bed = useRef<HTMLDivElement>(null)
  const [geometry,setGeometry] = useState<ReturnType<typeof layout>>()
  useLayoutEffect(() => {
    const el = bed.current!
    const observer = new ResizeObserver(() => {
      void pixels.then(alpha => {
        if (el.isConnected && el.firstElementChild) setGeometry(layout(el,alpha))
      })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [many])
  return {bed, geometry}
}
