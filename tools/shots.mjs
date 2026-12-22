// Captures fixed viewpoints and can play the scene through. Needs `npm run dev -- --port 5199`; PORT=5201 uses another port.
// node tools/shots.mjs <outDir> <view,view|play>   (LOW=1 for low detail)
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out, which] = process.argv
mkdirSync(out, { recursive: true })
export const VIEWS = {
  day: [0.42, [7.5, 9.5, 23], [-3.6, 1.6, 5]], door: [0.45, [-2.2, 1.9, 13], [-5.6, 1.5, 6.5]], gate: [0.4, [2, 2, 19], [-2.4, 1.6, 9]],
  veg: [0.44, [-10, 3.4, 18.5], [-9.4, 0.5, 11]], side: [0.6, [9, 3, 7], [-3, 1.8, 3.6]], sunset: [0.725, [7.5, 9.5, 23], [-3.6, 1.6, 5]],
  night: [0.93, [5, 7, 21], [-4, 1.5, 6]], pond: [0.4, [-6, 4, -9], [-20, -0.6, -24]], tree: [0.42, [20, 9, 8], [4, 1, -14]],
  hero: [0.42, [1.5, 1.3, -2.8], [0, 0.95, 0], 0], back: [0.42, [-1.6, 1.3, 3], [0, 0.95, 0], 0],
  // the rest are measured from the player; the last number is seconds spent walking first
  portrait: [0.42, [0.75, 1.6, -1.15], [0, 1.4, 0], 0], walk: [0.42, [3.4, 1.3, 0.6], [0, 0.9, 0], 1.37], run: [0.42, [3.4, 1.3, 0.6], [0, 0.9, 0], 1.5, 'run'],
  chop: [0.42, [2.6, 1.5, 1.6], [0, 1, 0.4], 0, 'chop'], carry: [0.42, [-2, 1.6, 2.6], [0, 0.95, 0], 0.9, 'carry'], wall: [0.42, [0, 0, 0], [0, 0, 0], 0, 'wall'], eaves: [0.42, [0, 0, 0], [0, 0, 0], 0, 'eaves'],
  grass: [0.42, [8, 1.1, 14], [2, 0.2, 9]], hearth: [0.44, [10, 6, -20], [20, 6, -36]], face: [0.45, [4.4, 1.6, 14.6], [1.5, 0.95, 12]],
  clothes: [0.42, [0, 0, 0], [0, 0, 0], 0, 'clothes'], outfits: [0.42, [0, 0, 0], [0, 0, 0], 0, 'outfits'],
}
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.setDefaultTimeout(90000)
let errors = 0
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) { errors++; console.log(m.type(), m.text().slice(0, 1200)) } })
p.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message) })
const open = async (q) => {
  await p.goto(`http://localhost:${process.env.PORT ?? 5199}/` + q)
  await p.waitForFunction(() => window.game)
  await p.evaluate(() => {
    const g = window.game
    g.renderer.setAnimationLoop(null)
    g.t = 100
    g.renderer.setPixelRatio(1); g.renderer.setSize(1280, 720, false)
    g.composer.setPixelRatio(1); g.composer.setSize(1280, 720)
    g.run = (s) => { for (let i = 0; i < s * 30; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
  })
}
const snap = async (n) => {
  // Flatten onto black, exactly as the page shows it.
  const d = await p.evaluate((low) => {
    const g = window.game, c = document.createElement('canvas'), v = g.renderer.domElement
    if (low) document.getElementById('detail').click()
    g.draw()
    c.width = v.width; c.height = v.height
    const x = c.getContext('2d')
    x.fillRect(0, 0, c.width, c.height)
    x.drawImage(v, 0, 0)
    return c.toDataURL('image/png')
  }, process.env.LOW === '1')
  writeFileSync(`${out}/${n}.png`, Buffer.from(d.split(',')[1], 'base64'))
}
if (which === 'play') {
  await open('')
  await p.evaluate(() => window.game.run(0.5)); await snap('play-1-title')
  await p.click('#play'); await p.evaluate(() => window.game.run(2)); await snap('play-2-mist')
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
    log.push(go(12, -17, 1), go(14, -26, 1), go(g.hearth.x, g.hearth.z, 4)); halt()
    for (let i = 0; i < 5; i++) { use(); g.run(0.4) }
    log.push(g.state().stage)
    return log
  })))
  await p.evaluate(() => window.game.run(4.8)); await snap('play-3-wave')
  await p.evaluate(() => window.game.run(9)); await snap('play-4-after')
  console.log(JSON.stringify(await p.evaluate(() => window.game.state())))
} else for (const n of which.split(',')) {
  const [t, eye, at, walk, pose] = VIEWS[n]
  await open('?lit&time=' + t)
  console.log(n, await p.evaluate(([e, l, walk, pose]) => {
    const g = window.game, q = g.player.pos
    g.run(1.2)
    if (pose === 'carry') g.player.carry(4)
    if (pose === 'run') dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
    if (pose === 'chop') { g.player.swing = 1; for (let i = 0; i < 9; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
    if (pose === 'wall' || pose === 'eaves') { document.getElementById('play').click(); pose === 'wall' ? q.set(-4.6, 0, 8.6) : q.set(-4.25, 0, 6.9); g.cam(Math.PI + 0.5, 0.4, 9); g.run(2); g.draw(); return 'game camera, ' + g.camera.position.distanceTo(q).toFixed(1) + ' m away' }
    if (pose === 'clothes') { document.getElementById('play').click(); g.run(0.2); document.getElementById('dress').click(); document.querySelector('#clothes .surprise').click(); g.run(2); return 'game camera' }
    if (pose === 'outfits') { // forty random outfits on one sheet, from the front and the back in turn
      const { dressing: { wardrobe }, renderer: r, player, sky: { sun } } = g, W = 160, H = 240, sheet = document.createElement('canvas'), x = sheet.getContext('2d'), cam = g.camera.clone()
      for (const c of g.scene.children) if (c !== player.group && c !== g.sky.group) c.visible = false
      sheet.width = W * 10; sheet.height = H * 4
      r.setSize(W, H, false)
      cam.aspect = W / H; cam.fov = 26; cam.updateProjectionMatrix()
      const a = Math.atan2(sun.position.x - sun.target.position.x, sun.position.z - sun.target.position.z)
      cam.position.set(q.x + Math.sin(a) * 4.4, q.y + 1.2, q.z + Math.cos(a) * 4.4); cam.lookAt(q.x, q.y + 0.9, q.z)
      for (let i = 0; i < 40; i++) {
        wardrobe.wearAll(wardrobe.random(i + 1))
        player.group.rotation.y = a + (i % 4 === 3 ? Math.PI - 0.6 : i % 2 ? 0.6 : -0.5)
        r.render(g.scene, cam)
        x.drawImage(r.domElement, (i % 10) * W, ((i / 10) | 0) * H)
      }
      g.sheet = sheet.toDataURL('image/png')
      return 'forty outfits'
    }
    if (walk) { document.getElementById('play').click(); g.cam(0, 0.4, 9); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); g.run(walk) }
    if (walk !== null) { e = [e[0] + q.x, e[1] + q.y, e[2] + q.z]; l = [l[0] + q.x, l[1] + q.y, l[2] + q.z] }
    g.view(e, l)
    g.renderer.info.autoReset = false; g.renderer.info.reset(); g.draw()
    return `${g.renderer.info.render.triangles} triangles, ${g.renderer.info.render.calls} calls`
  }, [eye, at, walk ?? null, pose]))
  const sheet = await p.evaluate(() => window.game.sheet)
  if (sheet) writeFileSync(`${out}/${n}.png`, Buffer.from(sheet.split(',')[1], 'base64'))
  else await snap(n)
}
console.log('errors:', errors)
await b.close()
