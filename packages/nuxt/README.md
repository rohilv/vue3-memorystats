# nuxt-memorystats

[![npm version](https://img.shields.io/npm/v/nuxt-memorystats.svg)](https://www.npmjs.com/package/nuxt-memorystats)
[![license](https://img.shields.io/npm/l/nuxt-memorystats.svg)](../../LICENSE)

A [Nuxt](https://nuxt.com) module that shows a live JS heap memory graph in a corner of your app while you develop,
with optional console warnings when the heap keeps growing (a leak). It wraps
[vue3-memorystats](https://github.com/rohilv/vue3-memorystats), which is based on Paul Irish's memory-stats.

**[Live demo of the plugin](https://rohilv.github.io/vue3-memorystats/)**

- On in `nuxt dev`, off in production builds by default. When off, nothing is added to your bundle.
- Client only: nothing is rendered on the server, so SSR is unaffected.
- Works in Chromium-based browsers (Chrome, Edge, Brave, Opera), which provide `performance.memory`. It does nothing useful in Firefox or Safari.

## Install

```
npx nuxi module add nuxt-memorystats
```

or manually:

```
npm install nuxt-memorystats
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['nuxt-memorystats']
})
```

That is all: start `nuxt dev` and the graph appears in the top-right corner.

## Options

```ts
export default defineNuxtConfig({
  modules: ['nuxt-memorystats'],
  memorystats: {
    enabled: true, // default: true in `nuxt dev`, false in production builds
    position: 'bottom-left', // 'top-right' (default), 'top-left', 'bottom-right', 'bottom-left'
    warnOnGrowth: true // default: false. Or { mb: 20, seconds: 10 }
  }
})
```

- `enabled`: set it to `true` to also show the overlay in a production build (for example a staging site).
- `warnOnGrowth`: logs a console warning when the lowest heap reading per window keeps rising. See
  ["Finding a leak"](https://github.com/rohilv/vue3-memorystats#finding-a-leak) in the plugin's README.

## The number never changes

Without the `--enable-precise-memory-info` flag, Chromium reports a rounded value that is rarely updated, so the
graph can look frozen. Start the browser with that flag; see
[Troubleshooting](https://github.com/rohilv/vue3-memorystats#troubleshooting) in the plugin's README.

## Compatibility

Tested on Nuxt 3.21.0, Nuxt 3.21.11 and Nuxt 4.7.1, with Node 22, 24 and 26. Nuxt older than 3.21 is not supported:
the build fails with `Cannot read properties of undefined (reading 'compatibilityVersion')`.

## Contributing

```
cd packages/nuxt
npm install
npm run dev:prepare
npm run dev          # runs ./playground
npm run build
npx playwright install chromium
npm test             # builds the playground and tests it in Chromium
npm run test:consumer -- 3.21.0   # installs the packed module into a fresh app on that Nuxt version
```

Releases are published from GitHub releases tagged `nuxt-v<version>` (for example `nuxt-v0.1.0`).
