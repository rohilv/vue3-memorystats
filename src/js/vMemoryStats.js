import MemoryStats from './memory-stats.mjs'
import { createGrowthWatcher } from './growthWatcher.js'

const POSITIONS = {
  'top-right': { top: '0', right: '0' },
  'top-left': { top: '0', left: '0' },
  'bottom-right': { bottom: '0', right: '0' },
  'bottom-left': { bottom: '0', left: '0' }
}

export default {
  install: (app, options = {}) => {
    const { enabled = true, position = 'top-right', warnOnGrowth = false } = options

    // Kept for backwards compatibility; safe to call without a DOM
    app.config.globalProperties.$updateMemmoryStats = (rAFloop) => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(rAFloop)
    }

    // Nothing to render on the server (SSR) or when disabled
    if (!enabled || typeof window === 'undefined' || typeof document === 'undefined') return

    if (!POSITIONS[position]) {
      console.warn(
        `[vue3-memorystats] Unknown position "${position}", using "top-right". ` +
          `Expected one of: ${Object.keys(POSITIONS).join(', ')}.`
      )
    }

    let mEl = document.createElement('div')
    mEl.style.position = 'fixed'
    Object.assign(mEl.style, POSITIONS[position] || POSITIONS['top-right'])
    mEl.style.opacity = '0.95'
    mEl.style.zIndex = '1000'

    let stats = new MemoryStats()
    mEl.appendChild(stats.domElement)

    let watch = warnOnGrowth
      ? createGrowthWatcher(warnOnGrowth === true ? {} : warnOnGrowth)
      : null

    let frame
    let rAFloop = () => {
      stats.update()
      if (watch) watch(performance.memory && performance.memory.usedJSHeapSize, performance.now())
      frame = requestAnimationFrame(rAFloop)
    }
    frame = requestAnimationFrame(rAFloop)
    document.body.appendChild(mEl)

    // Stop the loop and remove the overlay when the app is unmounted
    const unmount = app.unmount
    app.unmount = function (...args) {
      if (mEl) {
        cancelAnimationFrame(frame)
        mEl.remove()
        // Every closure created in install() shares one V8 context, and the app
        // keeps two of them ($updateMemmoryStats and this wrapper). Drop the
        // references so the detached overlay can be garbage collected.
        mEl = stats = watch = rAFloop = null
      }
      return unmount.apply(this, args)
    }
  }
}
