import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out, which = 'front', time = '0.42', person = 'sister', state = ''] = process.argv
const VIEWS = {
  y0: { yaw: 0.5 }, y1: { yaw: 1.28 }, y2: { yaw: 2.07 }, y3: { yaw: 2.85 }, y4: { yaw: 3.64 }, y5: { yaw: 4.4 }, y6: { yaw: 5.2 }, y7: { yaw: 6 },
  front: { yaw: 0.35 }, left: { yaw: -1.2 }, right: { yaw: 1.9 }, back: { yaw: 3.3 }, high: { yaw: 0.2, pitch: 1.1 }, low: { yaw: 3.4, pitch: 0.02 },
  fire: { yaw: 0.5, at: [-0.7, -0.6], dist: 4 }, bed: { yaw: -0.5, at: [0.6, -0.6], dist: 4 }, kitchen: { yaw: -1.1, at: [1.9, 0.9], dist: 4 }, table: { yaw: 1, at: [-0.6, 1.4], dist: 4 },
}
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.setDefaultTimeout(90000)
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) console.log(m.type(), m.text().slice(0, 900)) })
p.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1 })
await p.addInitScript(() => { try { localStorage.clear() } catch {} })
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?${state === 'asleep' ? 'step=done&' : 'lit&'}time=${time}`)
await p.waitForFunction(() => window.game)
await p.evaluate((person) => {
  const g = window.game
  g.renderer.setAnimationLoop(null)
  g.t = 100
  g.renderer.setPixelRatio(1); g.renderer.setSize(1280, 720, false); g.lookAt.fit()
  g.run = (s) => { for (let i = 0; i < s * 30; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
  g.key = (code, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
  document.getElementById('play').click()
  g.run(1)
  g.who = person
  const choice = document.querySelector(`input[name=person][value=${person}]`) ?? document.querySelectorAll('input[name=person]')[person === 'brother' ? 1 : 0]
  if (choice) { choice.click(); choice.form.requestSubmit(); g.run(2) }
}, person)
if (state === 'whole') await p.evaluate(() => { window.game.cottage.set('roof', 'whole'); window.game.cottage.set('bench window', 'whole') })
console.log(await p.evaluate(async () => {
  (await import('/src/game/people.ts')).wearLook(window.game.who)
  const g = window.game, { fromYard, toYard } = await import('/src/world/terrain.ts'), a = fromYard(0.6, 4)
  g.yard = { fromYard, toYard }
  g.player.place(a.x, a.z, 3.6); g.cam(0.5, 0.3, 8); g.run(0.5)
  const o = [g.state().action]
  g.key('KeyE', true); g.key('KeyE', false)
  g.run(4)
  const q = toYard(g.player.pos.x, g.player.pos.z)
  return JSON.stringify([...o, g.indoors.inside, q, g.state().action])
}))
for (const n of which.split(',')) {
  const d = await p.evaluate((v) => {
    const g = window.game, c = document.createElement('canvas'), from = g.renderer.domElement
    if (v.at) { const w = g.yard.fromYard(...v.at); g.player.place(w.x, w.z, v.yaw + 0.6) }
    g.cam(v.yaw, 0, 0)
    g.indoors.set?.(v.pitch ?? 0.52, v.dist ?? 7.4)
    g.run(1.5)
    g.renderer.info.autoReset = false; g.renderer.info.reset(); g.draw()
    const { triangles, calls } = g.renderer.info.render
    c.width = from.width; c.height = from.height
    c.getContext('2d').drawImage(from, 0, 0)
    return { url: c.toDataURL('image/png'), triangles, calls }
  }, VIEWS[n])
  console.log(n, d.triangles, 'triangles', d.calls, 'calls')
  writeFileSync(`${out}/${person}-${state || 'awake'}-${time}-${n}.png`, Buffer.from(d.url.split(',')[1], 'base64'))
}
await b.close()
