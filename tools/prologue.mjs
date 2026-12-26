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
if (part !== 'start') await p.addInitScript(([person, kind]) => { try { localStorage.clear(); localStorage.setItem('hearthwood', JSON.stringify({ version: 1, sections: { who: { person, name: 'Kim' }, story: { lit: false, clock: { food: 0.36, second: 0.4, bench: 0.5, evening: 0.79, lamp: 0.45 }[kind] ?? 0.08, laid: 0, down: [] }, torch: { sticks: 0 }, ...(kind === 'page' && { story: { lit: true, clock: 0.42 } }) } })) } catch {} }, [who, part])
const from = { start: '', fire: 'step=note', torch: 'step=sticks', rest: 'step=rest', food: 'step=food&time=0.36', bench: 'step=clear', lamp: 'step=second', evening: 'step=evening', second: 'step=second&time=0.4', page: 'step=page&lit&time=0.42', hearth: 'step=hearth&time=0.45' }[part]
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
  const { besideHouse } = await import('/src/world/terrain.ts')
  g.walk = (x, z, stop = 0.4) => { const q = toYard(x, z); g.go(q.x, q.z, stop); return Math.hypot(g.player.pos.x - x, g.player.pos.z - z) < stop + 0.3 }
  g.by = (i, x, z, stop) => { const q = besideHouse(i, x, z); return g.walk(q.x, q.z, stop) }
  g.find = async (id, stop = 1.1) => { const { x, z } = g.finds.spot(id); return g.walk(x, z, stop) }
  g.where = () => { const q = toYard(g.player.pos.x, g.player.pos.z); return `${g.opening.steps.step} | ${document.getElementById('goal').textContent} | ${g.state().action ?? '-'} | at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} | clock ${g.state().clock.toFixed(3)} | ${document.getElementById('thought').textContent}` }
})
const GX = await p.evaluate(async () => (await import('/src/world/yard.ts')).GATE.x)
const run = (s) => p.evaluate((s) => window.game.run(s), s)
const go = (x, z, stop) => p.evaluate((a) => window.game.go(...a), [x, z, stop])
const key = async (code, s = 1) => { await p.evaluate((c) => window.game.key(c), code); await run(s) }
const snap = async (name, cam) => {
  if (cam) { await p.evaluate((c) => window.game.cam(...c), cam); await run(0.7) }
  const line = await p.evaluate(() => { window.game.draw(); return window.game.where() })
  await p.screenshot({ path: `${out}/${name}.png` })
  console.log(name, '|', line)
}
const leave = async () => { await go(GX, 6); await go(GX, 9.2) }, back = async () => { await go(GX, 9.2); await go(GX, 6); await go(0.6, 4.4); await go(0.6, 3.2) }
const by = (...a) => p.evaluate((a) => window.game.by(...a), a), walk = (...a) => p.evaluate((a) => window.game.walk(...a), a), find = (id, stop) => p.evaluate((a) => window.game.find(...a), [id, stop])
const look = async (name, eye, at) => { await p.evaluate(([e, l]) => { window.game.view(e, l); window.game.draw() }, [eye, at]); await p.screenshot({ path: `${out}/${name}.png` }) }
if (part === 'food') {
  await p.click('#play'); await run(1); await go(0.6, 1.2); await key('KeyE', 5); await snap('40-hungry', [0.5, 0.3, 10])
  await leave(); await walk(0, 11.5); await snap('41-shapes', [3.6, 0.2, 9])
  await by(0, 0, 6.5, 0.6); await snap('42-first-house', [Math.PI - 2.45 + Math.PI, 0.22, 9])
  await by(0, -3.4, 4.3, 1.1); await run(0.3); await snap('43-berries'); await key('KeyE', 3); await snap('44-eaten'); await run(6)
  for (const id of ['recipe', 'scrap', 'pot']) { await find(id); await run(0.3); await key('KeyE', 0.9); await snap(`45-${id}`); if (id !== 'pot') await key('KeyE', 2.5); await run(3) }
  await snap('46-next', [Math.PI - 2.45, 0.2, 5]); await by(0, 0, 7, 0.5); await snap('47-pot-on-back', [-2.45 + Math.PI * 1.6, 0.2, 4])
}
if (part === 'second') {
  await p.click('#play'); await run(1); await leave(); await walk(4, 9); await walk(11, 8.5); await by(1, 0, 6.5, 0.6); await snap('50-second-house', [0.9, 0.22, 9])
  await find('seeds'); await run(0.3); await key('KeyE', 2); await snap('51-seeds', [0.9, 0.5, 5]); await run(5)
  await by(1, -3.4, 3.8, 0.4); await by(1, -5.6, 3.6, 0.5); await snap('52-foxes', [1.4, 0.35, 5]); await key('KeyE', 1.5); await snap('53-hello'); await p.evaluate(() => { const f = window.game.finds.foxes; window.game.near = [[f.x - 2.6, 1.5 + f.y, f.z - 2.4], [f.x, 0.4 + f.y, f.z]] }); await look('53-foxes', ...(await p.evaluate(() => window.game.near))); await by(1, 0, 7, 0.6); await snap('53-pot-back', [Math.PI - 2.2 + 0.6, 0.2, 4])
}
const at = (id, stop) => p.evaluate(([id, stop]) => { const s = window.game.errands.spot(id); return window.game.walk(s.x, s.z, stop) }, [id, stop])
if (part === 'bench') {
  await p.click('#play'); await run(1); await go(0.6, 1.2); await key('KeyE', 5); await snap('54-out', [0.5, 0.3, 9])
  await go(-6.2, 3.4); await go(-6.2, -3.6); await go(-3.4, -4.4); await snap('55-fallen', [0.5, 0.35, 7])
  for (let i = 0; i < 3; i++) { await go([-2.7, -3.9, -5][i], -5, 0.6); await key('KeyE', 2.2); if (i === 1) await snap('55-cutting') }
  await go(-3.4, -4.6); await snap('56-cleared', [0.5, 0.35, 7])
  for (let i = 0; i < 2; i++) { await key('KeyE', 2.4); await snap(`57-post-${i}`) }
  for (let i = 0; i < 3; i++) { await go(-3.4, -5); await key('KeyE', 2.4); await snap(`58-board-${i}`) }
  await run(5); await key('KeyE', 1); await snap('59-bench', [0.7, 0.12, 4])
}
if (part === 'lamp') {
  await p.click('#play'); await run(1); await leave(); await walk(4, 9); await walk(11, 8.5); await by(1, 0, 6.5, 0.6)
  await find('tin'); await run(0.3); await snap('70-tin', [2.6, 0.2, 4]); await snap('70-tin-side', [1.4, 0.2, 4]); await key('KeyE', 2); await find('seeds'); await run(0.3); await key('KeyE', 2); await snap('71-dusk', [0.9, 0.22, 9]); await at('duck', 1.1); await run(0.3); await snap('71-duck', [2.6, 0.3, 4]); await key('KeyE', 3); await snap('71-duck-line')
  await walk(11, 8.5); await walk(8, 6.5); await run(5); await snap('72-dark'); await walk(9.1, 2.6, 0.5); await walk(6.6, 8.2, 0.5); await run(1); await snap('73-stick'); await at('lamp', 1.4); await run(14); await snap('74-at-lamp', [0.2, 0.25, 7])
  await key('KeyE', 1.5); await snap('75-torch'); await key('KeyE', 2.6); await key('KeyE', 0.1); await run(1.6); await snap('76-lighting'); await run(4); await snap('77-path', [0.4, 0.3, 11]); await snap('77-thicket', [2.7 + Math.PI * 0, 0.22, 9])
  for (const id of ['reeds 0', 'poles 0', 'reeds 1', 'reeds 2', 'poles 1']) { await at(id, 1.2); await run(0.3); if (id === 'poles 0') await snap('78-in-thicket', [2.6, 0.2, 5]); await key('KeyE', 2.4) }
  await snap('79-gathered', [0.3, 0.25, 6]); await key('KeyE', 6); await snap('79-flies', [2.8, 0.2, 7]); await run(9); await snap('79-after')
}
if (part === 'evening') {
  await p.click('#play'); await run(1); await p.evaluate(() => window.game.farm.find('tomato-seeds', 3)); await snap('80-out', [0.5, 0.3, 9]); await go(0.6, 3.2); await key('KeyE', 5); await snap('81-in')
  await go(1.9, 0); await run(0.4); await snap('82-sill'); await key('KeyE', 3); await snap('83-cup', [-1.4, 0.4, 4]); await go(-1.2, -0.5); await snap('84-shelf', [0.1, 0.25, 4]); await run(4); await key('KeyE', 1.2); await run(3.4); await snap('85-dawn'); await run(3); await snap('86-day-two')
  await run(6); await snap('87-morning'); await go(-0.6, -0.9); await key('KeyE', 1); await key('KeyE', 2); await snap('88-photo')
}
if (part === 'hearth') {
  await p.click('#play'); await run(0.5); await snap('55-wood-goal')
  console.log(JSON.stringify(await p.evaluate(() => {
    const g = window.game, log = [], key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c }))
    const go = (x, z, stop) => { for (let i = 0; i < 1500; i++) { const dx = x - g.player.pos.x, dz = z - g.player.pos.z; if (Math.hypot(dx, dz) < stop) return true; g.cam(Math.atan2(-dx, -dz), 0.2, 9); if (!i) key('keydown', 'KeyW'); g.run(1 / 30) } return false }
    const halt = () => { key('keyup', 'KeyW'); g.run(0.4) }, use = () => { key('keydown', 'KeyE'); key('keyup', 'KeyE') }
    for (const c of g.chops) {
      log.push(go(c.x, c.z, 1.5)); halt()
      for (let i = 0; i < 3; i++) { use(); g.run(1) }
      g.run(2)
      for (const d of [1.1, 2]) go(c.x + Math.sin(c.away) * d, c.z + Math.cos(c.away) * d, 0.9)
      halt(); log.push(g.state().wood)
    }
    log.push(go(12, -17, 1), go(14, -26, 1), go(g.hearth.x, g.hearth.z, 2.4)); halt()
    for (let i = 0; i < 4; i++) { use(); g.run(0.7) }
    use(); g.run(2)
    log.push(g.state().stage)
    return log
  })))
  await p.evaluate(() => window.game.run(4.8)); await snap('56-wave')
  await p.evaluate(() => window.game.run(9)); await snap('57-scraps')
  console.log(JSON.stringify(await p.evaluate(() => window.game.state())))
}
if (part === 'page') {
  await p.click('#play'); await run(1); await snap('60-page', [2.6, 0.25, 9])
  for (const i of [2, 1, 0]) { await find(`scrap ${i}`, 1); await run(0.3); if (i === 1) await snap('61-scrap'); await key('KeyE', 1) }
  await snap('62-whole'); await key('KeyE', 1); await snap('63-thought'); await walk(8.8, 0.6); await walk(8, 5); await walk(1, 10.8); await back(); await key('KeyE', 5)
  await go(0.2, 1); await go(-0.7, 1.2); await run(0.3); await snap('64-pillow'); await key('KeyE', 0.8); await snap('65-map'); await key('KeyE', 1.2); await snap('66-trail')
  await p.evaluate(() => { const g = window.game, t = g.finds.spot('token'); g.player.place(t.x + 4, t.z + 3, 0); g.run(0.5) }); await find('token', 1); await run(0.3); await snap('67-token'); await look('67-close', ...(await p.evaluate(() => { const t = window.game.finds.spot('token'), g = window.game.hearth.group.position, d = Math.hypot(g.x - t.x, g.z - t.z), y = window.game.finds.spot('token').group.position.y; return [[t.x + (g.x - t.x) / d * 2.4 + 0.8, y + 0.4, t.z + (g.z - t.z) / d * 2.4], [t.x, y, t.z]] }))); await key('KeyE', 2); await snap('68-token-line'); await run(7); await snap('69-end')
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
console.log(part, 'errors:', errors)
if (errors) process.exitCode = 1
await b.close()
