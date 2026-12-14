import { changes, newGarden, validGarden, type Garden } from './model'

let stored: Garden | null = null
let pending: Garden | null = null
let timer: number
const key = 'thoughts-in-bloom-preview-v1'

export async function load() {
  stored = window.desktop ? await window.desktop.load() : JSON.parse(localStorage.getItem(key) ?? 'null')
  if (stored && !validGarden(stored)) throw new Error('Could not read pond data.')
  if (stored && 'sound' in stored.prefs) {
    // Drop the retired preference on the next metadata save, keeping board references intact.
    const { sound: _retired, ...prefs } = stored.prefs
    return { ...stored, prefs }
  }
  return stored ?? newGarden()
}

type SaveStatus = 'saving' | 'saved' | 'error'
let notify: (status: SaveStatus) => void = () => undefined
export function queueSave(next: Garden, status: typeof notify) {
  notify = status
  window.clearTimeout(timer)
  if (stored === next) return
  pending = next
  notify('saving')
  timer = window.setTimeout(flush, 280)
}
export function flush() {
  if (!pending) return true
  try {
    if (window.desktop) {
      if (!window.desktop.save(changes(stored, pending))) throw new Error('Could not commit changes.')
    } else localStorage.setItem(key, JSON.stringify(pending))
    stored = pending
    pending = null
    notify('saved')
    return true
  } catch {
    notify('error')
    return false
  }
}
window.addEventListener('beforeunload', event => {
  if (!flush()) {
    event.preventDefault()
    event.returnValue = true
  }
})
window.addEventListener('blur', flush)

export async function backup(data: Garden) {
  const json = JSON.stringify(data)
  if (window.desktop) return window.desktop.backup(json)
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  anchor.download = 'Thoughts in Bloom.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000)
  return true
}
