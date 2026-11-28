/* eslint-env node, es2021 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createGrowthWatcher } from '../src/js/growthWatcher.js'

const MB = 1024 * 1024

// Feeds one reading per second; `heapAt(t)` gives the heap in MB at second t
const run = (heapAt, totalSeconds, opts = {}) => {
  const warnings = []
  const sample = createGrowthWatcher({ mb: 10, seconds: 5, ...opts, warn: (...a) => warnings.push(a) })
  for (let t = 0; t <= totalSeconds; t++) sample(heapAt(t) * MB, t * 1000)
  return warnings
}

test('a steady sawtooth (normal GC) never warns', () => {
  assert.equal(run((t) => 50 + (t % 5) * 8, 120).length, 0)
})

test('a rising floor under a sawtooth warns, with structured data', () => {
  const warnings = run((t) => 50 + t * 0.5 + (t % 5) * 8, 60)
  assert.ok(warnings.length >= 1)
  const [message, data] = warnings[0]
  assert.match(message, /^\[vue3-memorystats\] JS heap floor rose by/)
  assert.ok(data.toBytes - data.fromBytes >= 10 * MB)
  assert.equal(typeof data.seconds, 'number')
})

test('warns again only after another full step of growth', () => {
  // floor rises 1 MB/s for 60s: about 60 MB in 10 MB steps
  const warnings = run((t) => 50 + t, 60)
  assert.ok(warnings.length >= 4 && warnings.length <= 6, `got ${warnings.length}`)
})

test('growth that comes back down resets the reference', () => {
  // climbs 8 MB, drops back, climbs 8 MB again: never 10 MB above the floor
  assert.equal(run((t) => 50 + ((t % 40) < 20 ? (t % 40) * 0.4 : 0), 120).length, 0)
})

test('readings of 0 (no performance.memory) are ignored', () => {
  assert.equal(run(() => 0, 60).length, 0)
})
