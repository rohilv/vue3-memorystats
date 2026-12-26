// E2E_CASE lets the tests build the same playground with different module options
const e2e = process.env.E2E_CASE

export default defineNuxtConfig({
  modules: ['../src/module'],
  compatibilityDate: '2026-01-01',
  devtools: { enabled: false },
  ...(e2e === 'enabled' && { memorystats: { enabled: true, position: 'bottom-left' } }),
  nitro: { output: { dir: process.env.E2E_OUT || '.output' } }
})
