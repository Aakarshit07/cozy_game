// Prints what each standard view costs, and fails when it costs more than the budget. Needs `npm run dev -- --port 5199`.
// node tools/perf.mjs [view,view]   (PORT=5201 uses another port, LOW=1 measures low detail)
// Counts are exact. Times depend on this computer and on what else it is doing: compare runs, do not quote them.
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const BUDGET = { calls: 260, triangles: 1.2e6, redraw: 1.3e6, script: 12, load: 20, leak: 0 }
const VIEWS = {
  day: [0.42, [7.5, 9.5, 23], [-3.6, 1.6, 5]], gate: [0.4, [2, 2, 19], [-2.4, 1.6, 9]], side: [0.6, [9, 3, 7], [-3, 1.8, 3.6]],
  pond: [0.4, [-6, 4, -9], [-20, -0.6, -24]], tree: [0.42, [20, 9, 8], [4, 1, -14]], hearth: [0.44, [10, 6, -20], [20, 6, -36]], night: [0.93, [5, 7, 21], [-4, 1.5, 6]],
}
const names = (process.argv[2] ?? Object.keys(VIEWS).join()).split(',')
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--js-flags=--expose-gc'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.setDefaultTimeout(90000)
p.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1 })
const url = `http://localhost:${process.env.PORT ?? 5199}/?lit&time=0.42`
await p.goto(url)
await p.waitForFunction(() => window.game)
await p.goto(url) // the first visit also waits for the dev server
await p.waitForFunction(() => window.game)
const load = await p.evaluate(() => performance.now() / 1000)
await p.evaluate(async (low) => {
  const g = window.game, { countPasses } = await import('/engine/perf/counter.three.ts')
  g.renderer.setAnimationLoop(null)
  if (low) document.getElementById('detail').click()
  // Everything happens except the painting itself, so the times are those of the script alone.
  const gl = g.renderer.getContext()
  for (const f of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) gl[f] = () => {}
  g.renderer.info.autoReset = false
  g.count = countPasses(g.renderer, g.scene)
  g.t = 100
  for (let i = 0; i < 30; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) }
}, process.env.LOW === '1')
const rows = [], over = []
for (const n of names) {
  const r = await p.evaluate(([e, l]) => {
    const g = window.game
    g.view(e, l); g.scenery?.shadows.refresh(); g.draw()
    g.view(e, l); const steady = g.count.during(g.draw)
    g.scenery?.shadows.refresh(); const redraw = g.count.during(g.draw)
    const times = []
    for (let i = 0; i < 40; i++) { const a = performance.now(); g.t += 1 / 60; g.step(1 / 60, g.t); g.view(e, l); g.draw(); times.push(performance.now() - a) }
    return { steady, redraw, script: times.sort((a, b) => a - b)[20] }
  }, VIEWS[n].slice(1))
  const s = r.steady, row = { view: n, calls: s.all.calls, triangles: s.all.triangles, 'world calls': s.world.calls, 'world tri': s.world.triangles, 'shadow calls': s.shadow.calls, 'shadow tri': s.shadow.triangles, effects: s.screen.calls, 'tri on shadow redraw': r.redraw.all.triangles, 'script ms': +r.script.toFixed(1) }
  rows.push(row)
  for (const [what, value, most] of [['calls', row.calls, BUDGET.calls], ['triangles', row.triangles, BUDGET.triangles], ['triangles on redraw', row['tri on shadow redraw'], BUDGET.redraw], ['script ms', row['script ms'], BUDGET.script]]) if (value > most) over.push(`${n}: ${what} ${value} is over ${most}`)
}
console.table(rows)
const memory = await p.evaluate(() => {
  const g = window.game, m = g.renderer.info.memory, detail = document.getElementById('detail')
  const now = () => ({ geometries: m.geometries, textures: m.textures })
  const both = () => { for (let i = 0; i < 2; i++) { detail.click(); g.draw() } }
  both()
  const before = now()
  for (let i = 0; i < 5; i++) both()
  const after = now()
  gc()
  const heap = performance.memory.usedJSHeapSize
  for (let i = 0; i < 100; i++) { g.t += 1 / 60; g.step(1 / 60, g.t) }
  const made = performance.memory.usedJSHeapSize - heap
  for (let i = 0; i < 100; i++) g.draw()
  return { ...after, leak: after.geometries - before.geometries + after.textures - before.textures, heapMB: +(heap / 1048576).toFixed(0), stepKB: +(made / 102400).toFixed(1), drawKB: +((performance.memory.usedJSHeapSize - heap - made) / 102400).toFixed(1) }
})
console.log(`load ${load.toFixed(1)} s, ${memory.geometries} shapes, ${memory.textures} textures, ${memory.heapMB} MB of script memory`)
console.log(`after ten detail changes: ${memory.leak} shapes or textures left behind; new objects per frame: ${memory.stepKB} KB in step, ${memory.drawKB} KB in draw`)
if (load > BUDGET.load) over.push(`load ${load.toFixed(1)} s is over ${BUDGET.load}`)
if (memory.leak > BUDGET.leak) over.push(`${memory.leak} shapes or textures leak`)
for (const o of over) console.log('OVER BUDGET ' + o)
if (over.length) process.exitCode = 1
await b.close()
