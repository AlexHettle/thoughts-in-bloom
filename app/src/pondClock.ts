/** Shared by all ponds and independent of animation frame delivery. */
export function makePondClock(running: boolean, now = () => performance.now()) {
  let anchor = now()
  let elapsed = 0
  function seconds() { return elapsed + (running ? (now() - anchor) / 1000 : 0) }
  function setRunning(active: boolean) {
    if (active === running) return
    elapsed = seconds()
    anchor = now()
    running = active
  }
  return { seconds, setRunning }
}
export type PondClock = ReturnType<typeof makePondClock>
