import { addPlugin, createResolver, defineNuxtModule } from '@nuxt/kit'

export interface ModuleOptions {
  /**
   * Render the overlay. Defaults to `true` in `nuxt dev` and `false` in production builds,
   * and when `false` the plugin and the memory-stats code are not bundled at all.
   */
  enabled?: boolean
  /** Corner of the viewport to place the overlay in. Default: 'top-right' */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'
  /**
   * Log a console warning when the heap's floor keeps rising, which is what a leak
   * looks like under normal GC. `true` uses the defaults. Default: false
   */
  warnOnGrowth?: boolean | { mb?: number; seconds?: number }
}

type RuntimeOptions = Pick<ModuleOptions, 'position' | 'warnOnGrowth'>

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    memorystats: RuntimeOptions
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'nuxt-memorystats',
    configKey: 'memorystats',
    compatibility: { nuxt: '>=3.21.0' }
  },
  defaults: (nuxt) => ({
    enabled: nuxt.options.dev,
    position: 'top-right',
    warnOnGrowth: false
  }),
  setup(options, nuxt) {
    if (!options.enabled) return

    const { resolve } = createResolver(import.meta.url)

    // The client plugin reads its options from public runtime config
    nuxt.options.runtimeConfig.public.memorystats = {
      position: options.position,
      warnOnGrowth: options.warnOnGrowth,
      ...(nuxt.options.runtimeConfig.public.memorystats as RuntimeOptions | undefined)
    }

    // Client only: the overlay needs a DOM and `performance.memory`
    addPlugin({ src: resolve('./runtime/plugin.client'), mode: 'client' })
  }
})
