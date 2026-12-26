/* eslint-env node, es2021 */
// Builds the playground with real Nuxt and loads it in Chromium: npm test
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../', import.meta.url))
const servers = []
let browser

// Servers run in their own process group so one kill takes the whole tree (nuxt dev forks a worker)
const start = (cmd, args, options) => {
  const child = spawn(cmd, args, { ...options, stdio: 'ignore', detached: true })
  servers.push(child)
  return child
}
const stop = (child) => {
  try {
    process.kill(-child.pid)
  } catch {
    /* already gone */
  }
}

const freePort = () =>
  new Promise((resolve) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })

// Build the playground once per case, then serve the production output
async function buildAndServe(caseName) {
  const out = `.e2e-${caseName}`
  rmSync(root + out, { recursive: true, force: true })
  execFileSync('npx', ['nuxt', 'build', 'playground'], {
    cwd: root,
    env: { ...process.env, E2E_CASE: caseName, E2E_OUT: root + out },
    stdio: 'pipe'
  })
  const port = await freePort()
  start(process.execPath, [`${root}${out}/server/index.mjs`], {
    env: { ...process.env, PORT: String(port), NITRO_PORT: String(port) }
  })
  const url = `http://127.0.0.1:${port}/`
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(url)).ok) return { url, dir: root + out }
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`playground (${caseName}) did not start`)
}

// 'msText' is an id created by memory-stats.mjs, so it only appears if the library is bundled
const bundledJs = (dir) => {
  const assets = `${dir}/public/_nuxt`
  return readdirSync(assets)
    .filter((f) => f.endsWith('.js'))
    .map((f) => [f, readFileSync(`${assets}/${f}`, 'utf8')])
}

before(async () => {
  browser = await chromium.launch()
})

after(async () => {
  await browser?.close()
  servers.forEach(stop)
  for (const c of ['enabled', 'default']) rmSync(`${root}.e2e-${c}`, { recursive: true, force: true })
})

test('enabled: server render is clean and the overlay appears in the browser', async () => {
  const { url, dir } = await buildAndServe('enabled')

  // Control for the production-default test below: the marker is found when the module is on
  assert.ok(
    bundledJs(dir).some(([, code]) => code.includes('msText')),
    'enabled build should bundle memory-stats'
  )

  const res = await fetch(url)
  assert.equal(res.status, 200)
  const html = await res.text()
  assert.match(html, /nuxt-memorystats playground/)
  assert.ok(!html.includes('id="stats"'), 'the overlay must not be server rendered')

  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForSelector('#stats', { timeout: 10000 })

  // position: 'bottom-left' reached the plugin through runtimeConfig
  const box = await page.evaluate(() => {
    const r = document.getElementById('stats').parentElement.getBoundingClientRect()
    return { left: r.left, bottomGap: innerHeight - r.bottom }
  })
  assert.equal(box.left, 0)
  assert.equal(box.bottomGap, 0)
  assert.deepEqual(errors, [])
  await page.close()
})

test('default production build: no overlay and no memory-stats code in the bundle', async () => {
  const { url, dir } = await buildAndServe('default')

  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  await page.goto(url)
  await page.waitForSelector('main')
  await page.waitForTimeout(500)
  assert.equal(await page.locator('#stats').count(), 0)
  assert.deepEqual(errors, [])
  await page.close()

  const files = bundledJs(dir)
  assert.ok(files.length > 0)
  for (const [f, code] of files) {
    assert.ok(!code.includes('msText'), `${f} bundles memory-stats`)
  }
})

test('nuxt dev enables the overlay by default', async () => {
  const port = await freePort()
  start(
    process.execPath,
    [`${root}node_modules/nuxt/bin/nuxt.mjs`, 'dev', 'playground', '--port', String(port), '--host', '127.0.0.1'],
    { cwd: root, env: { ...process.env, NUXT_TELEMETRY_DISABLED: '1' } }
  )
  const url = `http://127.0.0.1:${port}/`
  let up = false
  for (let i = 0; i < 150 && !up; i++) {
    try {
      up = (await fetch(url)).ok
    } catch {
      /* not up yet */
    }
    if (!up) await new Promise((r) => setTimeout(r, 200))
  }
  assert.ok(up, 'nuxt dev did not start')

  const page = await browser.newPage()
  await page.goto(url)
  await page.waitForSelector('#stats', { timeout: 20000 })
  await page.close()
})
