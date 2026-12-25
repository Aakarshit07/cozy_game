import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out, which = 'second', time = '0.42'] = process.argv
const ROUND = ['front', 'left', 'right', 'back']
const HOUSES = {
  design: { from: '/src/world/house/design.ts', name: 'designHouse', views: ROUND },
  varied: { from: '/tools/stress-house.ts', name: 'stressHouse', views: ROUND },
  second: { from: '/tools/second-house.ts', name: 'SECOND_HOUSE', views: ['front', 'left', 'right', 'back', 'door', 'far'] },
  whole: { from: '/src/world/house/recipe.ts', name: 'COTTAGE_RECIPE', states: {}, views: ['front', 'roof', 'window'] },
  torn: { from: '/src/world/house/recipe.ts', name: 'COTTAGE_RECIPE', views: ['front', 'left', 'right', 'back', 'roof', 'eaves', 'foot'] },
}
const VIEWS = {
  front: [[4, 4.2, 13], [0, 2.4, 0]], left: [[-11, 4.5, 6.5], [0, 2.4, 0]], right: [[11.5, 4, 3.5], [0, 2.4, 0]], back: [[-4.6, 3.6, -9.2], [0.4, 2.2, 0]],
  door: [[-1.6, 1.9, 7.4], [-1.4, 1.6, 2.4]], far: [[16, 9, 24], [0, 2, 0]], roof: [[2.4, 6.4, 6.2], [1.8, 4.2, 1]], eaves: [[-0.6, 5.6, 6.4], [-0.4, 3.3, 2.3]], foot: [[5.6, 1.5, 5.2], [3.1, 0.6, 2.3]], window: [[-2.4, 1.8, 6], [-2, 1.5, 2.3]],
}
const [kind, seed] = which.split('-')
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
let errors = 0
p.setDefaultTimeout(90000)
p.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message) })
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) { errors++; console.log(m.text().slice(0, 600)) } })
await p.addInitScript(() => { try { localStorage.clear() } catch {} })
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?${time === 'mist' ? 'step=done&time=0.42' : `lit&time=${time}`}`)
await p.waitForFunction(() => window.game)
const cost = await p.evaluate(async ({ from, name, states, seed }) => {
  const g = window.game, paths = ['/src/world/house/house.ts', from, '/src/world/terrain.ts']
  const [{ makeHouse }, recipes, { COTTAGE, fromYard }] = await Promise.all(paths.map((p) => import(p)))
  g.renderer.setAnimationLoop(null)
  g.renderer.setPixelRatio(1); g.renderer.setSize(1280, 720, false); g.lookAt.fit()
  for (let i = 0; i < 40; i++) g.step(1 / 30, 100 + i / 30)
  for (const o of g.scene.children) if (o.position.x === COTTAGE.x && o.position.z === COTTAGE.z) o.visible = false
  g.player.group.visible = false
  const recipe = seed ? recipes[name](seed) : recipes[name]
  const house = makeHouse(states ? { ...recipe, states } : recipe, g.scenery.swap)
  house.group.position.set(COTTAGE.x, 0, COTTAGE.z)
  house.group.rotation.y = COTTAGE.turn
  g.scenery.still(house.group)
  house.update(g.state().wake, g.sky.night)
  g.look = ([e, l]) => { const at = ([x, y, z]) => { const q = fromYard(x, z); return [q.x, y, q.z] }; g.view(at(e), at(l)) }
  let calls = 0, triangles = 0
  house.group.traverse((o) => {
    if (!o.isMesh) return
    calls++
    triangles += ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : 1)
  })
  return { calls, triangles }
}, { ...HOUSES[kind], seed: Number(seed) })
console.log(which, JSON.stringify(cost))
for (const n of HOUSES[kind].views) {
  const d = await p.evaluate((v) => {
    const g = window.game, c = document.createElement('canvas'), from = g.renderer.domElement
    g.look(v); g.scenery.shadows.refresh(); g.draw()
    c.width = from.width; c.height = from.height
    c.getContext('2d').drawImage(from, 0, 0)
    return c.toDataURL('image/png')
  }, VIEWS[n])
  writeFileSync(`${out}/${which}-${time}-${n}.png`, Buffer.from(d.split(',')[1], 'base64'))
}
console.log('errors:', errors)
process.exitCode = errors ? 1 : 0
await b.close()
