import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out, part = 'start', who = 'sister', size = '1280x720'] = process.argv
const [width, height] = size.split('x').map(Number)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width, height } })
p.setDefaultTimeout(90000)
let errors = 0
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) { errors++; console.log(m.type(), m.text().slice(0, 900)) } })
p.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message) })
if (part !== 'start') await p.addInitScript((person) => { try { localStorage.clear(); localStorage.setItem('hearthwood', JSON.stringify({ version: 1, sections: { who: { person, name: 'Kim' }, story: { lit: false, clock: 0.08, laid: 0, down: [] }, torch: { sticks: 0 } } })) } catch {} }, who)
const from = { start: '', fire: 'step=note', torch: 'step=sticks', rest: 'step=rest' }[part]
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?${from}`)
await p.waitForFunction(() => window.game)
await p.evaluate(async () => {
  const g = window.game, { fromYard, toYard } = await import('/src/world/terrain.ts')
  g.renderer.setAnimationLoop(null)
  g.t = 100
  g.renderer.setPixelRatio(1); g.renderer.setSize(innerWidth, innerHeight, false); g.lookAt.fit()
  g.run = (s) => { for (let i = 0; i < s * 30; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
  g.key = (code) => { dispatchEvent(new KeyboardEvent('keydown', { code })); dispatchEvent(new KeyboardEvent('keyup', { code })) }
  g.go = (x, z, stop = 0.35) => {
    const t = fromYard(x, z)
    for (let i = 0; i < 700; i++) {
      const dx = t.x - g.player.pos.x, dz = t.z - g.player.pos.z
      if (Math.hypot(dx, dz) < stop) break
      g.cam(Math.atan2(-dx, -dz), 0.3, 8)
      if (!i) dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
      g.run(1 / 30)
    }
    dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
    g.run(0.2)
  }
  g.where = () => { const q = toYard(g.player.pos.x, g.player.pos.z); return `${g.opening.steps.step} | ${document.getElementById('goal').textContent} | ${g.state().action ?? '-'} | at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} | clock ${g.state().clock.toFixed(3)} | ${document.getElementById('thought').textContent}` }
})
const run = (s) => p.evaluate((s) => window.game.run(s), s)
const go = (x, z, stop) => p.evaluate((a) => window.game.go(...a), [x, z, stop])
const key = async (code, s = 1) => { await p.evaluate((c) => window.game.key(c), code); await run(s) }
const snap = async (name, cam) => {
  if (cam) { await p.evaluate((c) => window.game.cam(...c), cam); await run(0.7) }
  const line = await p.evaluate(() => { window.game.draw(); return window.game.where() })
  await p.screenshot({ path: `${out}/${name}.png` })
  console.log(name, '|', line)
}
if (part === 'start') {
  await run(1); await p.waitForTimeout(300); await snap('01-title')
  if (process.env.ONLY) { await p.click('#play'); await run(2); await p.waitForTimeout(800); await snap('02-choose'); await b.close(); process.exit() }
  await p.click('#play'); await run(2); await p.waitForTimeout(800); await snap('02-choose')
  await p.locator('#choose input[value=brother]').check(); await run(0.5); await snap('03-choose-brother')
  await p.locator(`#choose input[value=${who}]`).check(); await p.fill('#choose [name=name]', 'Kim'); await p.click('#choose button')
  await p.waitForTimeout(400); await p.click('#comic .next'); await p.waitForTimeout(700); await snap('04-comic-two')
  for (let i = 0; i < 4; i++) { await p.click('#comic .next'); await p.waitForTimeout(60) }
  await p.waitForTimeout(700); await snap('05-comic'); await p.click('#comic .next'); await p.waitForTimeout(1400)
  await run(2.5); await snap('06-fly-far'); await run(5.2); await snap('07-fly-near'); await run(3.3); await run(3); await snap('08-asleep')
  await run(9); await snap('09-haze'); await run(9); await snap('10-cold')
  await go(-0.05, -0.95); await snap('11-pegs')
}
if (part === 'fire') {
  await p.click('#play'); await run(1.2); await snap('12-note-goal')
  await go(-0.75, 1.2); await run(0.5); await snap('13-by-note'); await key('KeyE', 0.8); await snap('14-note'); await key('KeyE', 1); await snap('15-after-note')
  await go(0.6, 1.2); await key('KeyE', 6); await snap('16-outside', [0.5, 0.35, 9])
  for (const [x, z] of [[-1.5, 4.7], [-3.1, 5.3], [-4.9, 3.6]]) { await go(x, z, 0.8); await run(1.2) }
  await go(0.6, 4.2); await go(0.6, 3.2); await key('KeyE', 5); await go(-0.6, -0.4); await go(-1.4, -0.7); await snap('17-fireplace')
  await key('KeyE', 6.5); await snap('18-parting'); await run(9); await snap('19-warm', [0.9, 0.4, 7])
  await go(-0.6, -0.9); await run(8); await key('KeyE', 0.6); await snap('20-picture-dark')
  await go(0.6, 1.2); await key('KeyE', 5); await go(0.4, 3.6); await go(-1.45, 3.5); await run(0.3); await snap('21-shutter')
  await key('KeyE', 3); await snap('22-mended')
}
if (part === 'torch') {
  await p.click('#play'); await run(1.2); await snap('23-sticks', [0.5, 0.35, 9])
  for (const [x, z] of [[3.9, 3.7], [5.7, 1.4], [6.3, 5.4]]) { await go(x, z, 0.5); await run(1.2) }
  await snap('24-got-sticks'); await key('KeyE', 2); await snap('25-torch', [0.5, 0.3, 5]); await snap('25-torch-face', [-1.6, 0.2, 4])
  await go(4, 10.4, 0.6); await snap('26-edge', [-0.2, 0.3, 7])
  await go(0.6, 4.6); await go(0.6, 3.2); await key('KeyE', 5); await go(-1.2, -0.5); await snap('27-rest')
}
if (part === 'rest') {
  await p.click('#play'); await run(1); await go(-1.2, -0.5); await key('KeyE', 1.2); await snap('28-nodding'); await run(3.4); await snap('29-dawn'); await run(3); await snap('30-chapter')
  await run(4); await run(2); await snap('31-morning'); await go(-0.6, -0.9); await key('KeyE', 1); await snap('32-picture'); await key('KeyE', 1); await snap('33-thought')
  await run(6); await go(0.6, 1.2); await key('KeyE', 5); await snap('34-day-out', [0.5, 0.3, 10])
}
console.log('errors:', errors)
await b.close()
