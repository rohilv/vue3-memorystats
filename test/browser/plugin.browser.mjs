/* eslint-env node, es2021 */
// Runs in real Chromium: npm run test:browser
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('../../', import.meta.url))
const ORIGIN = 'http://memorystats.test'
const FILES = {
  '/vue.js': 'node_modules/vue/dist/vue.esm-browser.prod.js',
  '/vMemoryStats.js': 'src/js/vMemoryStats.js',
  '/memory-stats.mjs': 'src/js/memory-stats.mjs',
  '/growthWatcher.js': 'src/js/growthWatcher.js'
}

const PAGE = `<!doctype html><div id="app"></div>
<script type="module">
  import { createApp, h } from '/vue.js'
  import vMemoryStats from '/vMemoryStats.js'
  // Kept at module scope, like the usual main.js
  window.app = createApp({ render: () => h('p', 'hello') })
  window.app.use(vMemoryStats)
  window.app.mount('#app')
  window.ready = true
</script>`

test('overlay is collectable after app.unmount() while the app object is still referenced', async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.route(`${ORIGIN}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: PAGE })
      if (!FILES[path]) return route.fulfill({ status: 404, body: '' })
      route.fulfill({
        contentType: 'text/javascript',
        body: await readFile(root + FILES[path], 'utf8')
      })
    })
    await page.goto(`${ORIGIN}/`)
    // Return a boolean: returning the element would hand Playwright a handle that retains it
    await page.waitForFunction(() => Boolean(window.ready && document.getElementById('stats')))

    await page.evaluate(() => {
      window.overlayRef = new WeakRef(document.getElementById('stats'))
      window.app.unmount()
    })
    assert.equal(await page.evaluate(() => document.getElementById('stats')), null)

    // A WeakRef target can survive the first GC after it is created, even with
    // no other references, so collect and check a few times with a pause
    const cdp = await page.context().newCDPSession(page)
    let collected = false
    for (let i = 0; i < 10 && !collected; i++) {
      await cdp.send('HeapProfiler.collectGarbage')
      await page.waitForTimeout(100)
      collected = await page.evaluate(() => window.overlayRef.deref() === undefined)
    }
    assert.ok(collected, 'overlay DOM is still retained after unmount')
    assert.equal(await page.evaluate(() => typeof window.app), 'object')
  } finally {
    await browser.close()
  }
})

test('warnOnGrowth logs a console warning when the heap floor keeps rising', async () => {
  // Without this flag Chromium rounds and rarely updates performance.memory
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] })
  try {
    const page = await browser.newPage()
    const page2 = PAGE.replace(
      'window.app.use(vMemoryStats)',
      'window.app.use(vMemoryStats, { warnOnGrowth: { mb: 2, seconds: 0.25 } })'
    )
    await page.route(`${ORIGIN}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/') return route.fulfill({ contentType: 'text/html', body: page2 })
      if (!FILES[path]) return route.fulfill({ status: 404, body: '' })
      route.fulfill({
        contentType: 'text/javascript',
        body: await readFile(root + FILES[path], 'utf8')
      })
    })
    const warning = page.waitForEvent('console', {
      predicate: (msg) => msg.type() === 'warning' && msg.text().includes('JS heap floor rose'),
      timeout: 15000
    })
    await page.goto(`${ORIGIN}/`)
    await page.waitForFunction(() => Boolean(window.ready))
    // Leak about 1 MB every 100 ms
    await page.evaluate(() => {
      window.leak = []
      setInterval(() => window.leak.push(new Array(128 * 1024).fill(Math.random())), 100)
    })
    assert.match((await warning).text(), /^\[vue3-memorystats\] JS heap floor rose by/)
  } finally {
    await browser.close()
  }
})
