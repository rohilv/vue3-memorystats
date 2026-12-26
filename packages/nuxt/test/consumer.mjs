/* eslint-env node, es2021 */
// Installs the packed module into a fresh app on a given Nuxt version, builds it and loads it
// in Chromium. Run after `npm run build`:  node test/consumer.mjs [nuxt version or range]
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const nuxtVersion = process.argv[2] || '^4.0.0'
const root = fileURLToPath(new URL('../', import.meta.url))
const work = mkdtempSync(join(tmpdir(), 'nuxt-memorystats-consumer-'))
const app = join(work, 'app')
mkdirSync(app)

const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, stdio: 'pipe', env: { ...process.env, NUXT_TELEMETRY_DISABLED: '1' } }).toString()

let server
let browser
try {
  const tarball = join(work, run('npm', ['pack', '--pack-destination', work, '--silent'], root).trim().split('\n').pop())

  writeFileSync(join(app, 'package.json'), JSON.stringify({
    name: 'consumer',
    private: true,
    type: 'module',
    dependencies: { nuxt: nuxtVersion, vue: '^3.5.0', 'vue-router': '^4.5.0', 'nuxt-memorystats': `file:${tarball}` }
  }))
  writeFileSync(join(app, 'nuxt.config.ts'), `export default defineNuxtConfig({
  modules: ['nuxt-memorystats'],
  compatibilityDate: '2026-01-01',
  devtools: { enabled: false },
  memorystats: { enabled: true, position: 'top-left' }
})
`)
  writeFileSync(join(app, 'app.vue'), '<template><main><h1>consumer</h1></main></template>\n')

  run('npm', ['install', '--no-audit', '--no-fund', '--silent'], app)
  const installed = JSON.parse(readFileSync(join(app, 'node_modules/nuxt/package.json'), 'utf8')).version
  console.log(`consumer app on nuxt ${installed}`)

  run('node', ['node_modules/nuxt/bin/nuxt.mjs', 'build'], app)

  const port = await new Promise((resolve) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    cwd: app,
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
    detached: true
  })
  const url = `http://127.0.0.1:${port}/`
  let up = false
  for (let i = 0; i < 50 && !up; i++) {
    try {
      up = (await fetch(url)).ok
    } catch {
      /* not up yet */
    }
    if (!up) await new Promise((r) => setTimeout(r, 200))
  }
  assert.ok(up, 'consumer app did not start')

  const html = await (await fetch(url)).text()
  assert.ok(!html.includes('id="stats"'), 'the overlay must not be server rendered')

  browser = await chromium.launch()
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForSelector('#stats', { timeout: 10000 })
  const box = await page.evaluate(() => {
    const r = document.getElementById('stats').parentElement.getBoundingClientRect()
    return { left: r.left, top: r.top }
  })
  assert.deepEqual(box, { left: 0, top: 0 }, 'position: top-left should reach the plugin')
  assert.deepEqual(errors, [])
  console.log(`ok: overlay renders at top-left on nuxt ${installed}`)
} finally {
  await browser?.close()
  try {
    if (server) process.kill(-server.pid)
  } catch {
    /* already gone */
  }
  rmSync(work, { recursive: true, force: true })
}
