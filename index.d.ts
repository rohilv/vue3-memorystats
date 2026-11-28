import type { App } from 'vue'

export interface MemoryStatsOptions {
  /** Set to false to skip rendering the overlay, e.g. `enabled: import.meta.env.DEV`. Default: true */
  enabled?: boolean
  /** Corner of the viewport to place the overlay in. Default: 'top-right' */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  /**
   * Log a console warning when the heap's floor (its lowest reading per window) keeps rising,
   * which is what a leak looks like under normal GC. `true` uses the defaults. Default: false
   */
  warnOnGrowth?: boolean | GrowthWarningOptions
}

export interface GrowthWarningOptions {
  /** Warn each time the floor rises by this many MB. Default: 20 */
  mb?: number
  /** Length of the window the floor is taken over, in seconds. Default: 10 */
  seconds?: number
}

declare const vMemoryStats: {
  install(app: App, options?: MemoryStatsOptions): void
}

export default vMemoryStats

declare module 'vue' {
  interface ComponentCustomProperties {
    $updateMemmoryStats: (callback: FrameRequestCallback) => void
  }
}
