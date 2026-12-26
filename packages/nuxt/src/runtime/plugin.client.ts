import { defineNuxtPlugin, useRuntimeConfig } from '#imports'
import vMemoryStats from 'vue3-memorystats'

export default defineNuxtPlugin((nuxtApp) => {
  const options = useRuntimeConfig().public.memorystats
  nuxtApp.vueApp.use(vMemoryStats, { ...options, enabled: true })
})
