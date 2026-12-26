# vue3-memorystats

[![npm version](https://img.shields.io/npm/v/vue3-memorystats.svg)](https://www.npmjs.com/package/vue3-memorystats)
[![CI](https://github.com/rohilv/vue3-memorystats/actions/workflows/ci.yml/badge.svg)](https://github.com/rohilv/vue3-memorystats/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/vue3-memorystats.svg)](LICENSE)

**vue3-memorystats** adds a live memory usage graph to your Vue 3 app with one line: `app.use(vMemoryStats)`.
It is a Vue 3 plugin based on [Paul Irish's memory-stats](https://github.com/paulirish/memory-stats.js).

**[Live demo](https://rohilv.github.io/vue3-memorystats/)**

It works in Chromium-based browsers (Chrome, Edge, Brave, Opera), which provide `performance.memory`, but not in Firefox or Safari. For precise numbers, start the browser with `--enable-precise-memory-info` (see below).

![Memory Stats](src/assets/memory.gif)

## Installation

```
npm install vue3-memorystats
```

## Usage

```
// main.js
import { createApp } from 'vue'
import App from './App.vue'
import vMemoryStats from 'vue3-memorystats'

const app = createApp(App)
app.use(vMemoryStats)
app.mount('#app')
```

### Options

```
app.use(vMemoryStats, {
  enabled: import.meta.env.DEV, // default: true. Set to false to render nothing, e.g. in production
  position: 'bottom-left', // 'top-right' (default), 'top-left', 'bottom-right', 'bottom-left'
  warnOnGrowth: true // default: false. Or { mb: 20, seconds: 10 }; see "Finding a leak" below
})
```

- The overlay is removed, its update loop stopped and its memory released when you call `app.unmount()`.
- Safe to install during server-side rendering (Nuxt, etc.): it does nothing without a DOM.
- TypeScript types are included.

## Nuxt

Using Nuxt? Use the module: [`nuxt-memorystats`](packages/nuxt#readme). It shows the overlay in `nuxt dev`, adds nothing
to production builds, and is configured from `nuxt.config.ts`.

## Start your browser with --enable-precise-memory-info

The examples below use Chrome. For another Chromium-based browser (such as Edge), pass the same flags to that browser's executable.

```
# Linux
google-chrome --enable-precise-memory-info --enable-memory-info

#MacOS
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --enable-precise-memory-info --enable-memory-info
or
open -a 'Google Chrome' --args --enable-precise-memory-info --enable-memory-info
```

## Finding a leak

The graph tells you memory is growing, not what is growing. For that, use heap snapshots.

**1. Get a warning.** With `warnOnGrowth: true`, the plugin watches the heap's *floor*: the lowest reading in each 10-second window. Garbage collection makes the heap rise and fall, so a high peak means little. A floor that keeps climbing is what a leak looks like. Each time the floor rises by 20 MB, you get a console warning that starts with `[vue3-memorystats] JS heap floor rose by`, followed by an object with `fromBytes`, `toBytes` and `seconds`. It needs `--enable-precise-memory-info`: with rounded readings the floor rarely moves, so it stays quiet.

**2. Compare two snapshots.** In DevTools > Memory, take a heap snapshot, repeat the action you suspect (open and close a dialog, change route), take another, and choose *Comparison*. In a Vue app, look for component instances, detached DOM nodes and closures that should have gone away on unmount.

**With an AI agent.** If you use the [Chrome DevTools MCP server](https://github.com/ChromeDevTools/chrome-devtools-mcp) (v1.13 or later), the agent can see the warning through `list_console_messages`. It can then take snapshots, diff them with `compare_heapsnapshots` and run `analyze_heapsnapshot_contexts` to see which closures keep memory alive. It can also analyse `.heapsnapshot` files you saved yourself, without a browser.

## Troubleshooting

**The number never changes.** Without `--enable-precise-memory-info`, Chromium reports a rounded value that is rarely updated, so the graph can look frozen however much memory your page uses (it commonly sticks at a single value such as `9.54 MB`). Restart the browser with the flag as shown above. The [live demo](https://rohilv.github.io/vue3-memorystats/) tells you when it detects this.

**It shows `n/a`.** The browser does not provide `performance.memory`. That is the case for Firefox and Safari, and for every browser on iOS, which all use WebKit. Use a Chromium-based browser.

**Mobile.** On Android, Chrome gives you no simple way to pass the flag, so the overlay will usually show rounded values there. To inspect a phone's real heap, connect it over USB and use DevTools remote debugging (`chrome://inspect` on your desktop). On iOS this plugin cannot work.

## Development

```
// install dependencies
npm install
// run example locally and start server
npm run dev
// unit tests (no browser)
npm test
// browser tests in Chromium (unmount releases memory, warnOnGrowth works)
npx playwright install chromium
npm run test:browser
```
