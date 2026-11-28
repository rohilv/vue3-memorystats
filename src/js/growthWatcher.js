const MB = 1024 * 1024
const fmt = (bytes) => (bytes / MB).toFixed(1) + ' MB'

/**
 * Watches the floor of the JS heap: the lowest reading in each window of
 * `seconds`. Garbage collection makes the heap rise and fall, so peaks say
 * little; a floor that keeps climbing is what a leak looks like. Warns each
 * time the floor has risen by `mb` above the lowest floor since the last
 * warning.
 *
 * Returns `sample(usedJSHeapSize, nowMs)`. Readings of 0 (no API) are ignored.
 */
export function createGrowthWatcher({ mb = 20, seconds = 10, warn = console.warn } = {}) {
  const windowMs = seconds * 1000
  const step = mb * MB
  let windowStart = null
  let windowMin = Infinity
  let ref = null // { bytes, time }: the floor growth is measured from

  return function sample(bytes, now) {
    if (!bytes) return
    if (windowStart === null) windowStart = now
    if (bytes < windowMin) windowMin = bytes
    if (now - windowStart < windowMs) return

    const floor = windowMin
    windowStart = now
    windowMin = Infinity

    if (ref === null || floor < ref.bytes) {
      ref = { bytes: floor, time: now }
      return
    }
    if (floor - ref.bytes >= step) {
      const elapsed = Math.round((now - ref.time) / 1000)
      warn(
        `[vue3-memorystats] JS heap floor rose by ${fmt(floor - ref.bytes)} in ${elapsed}s ` +
          `(${fmt(ref.bytes)} → ${fmt(floor)}) and has not come back down. This can mean a memory leak: ` +
          'take a heap snapshot, repeat the action you suspect, take another and compare them.',
        { fromBytes: ref.bytes, toBytes: floor, seconds: elapsed }
      )
      ref = { bytes: floor, time: now }
    }
  }
}
