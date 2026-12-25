import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out, which] = process.argv
mkdirSync(out, { recursive: true })
export const VIEWS = {
  day: [0.42, [7.5, 9.5, 23], [-3.6, 1.6, 5]], door: [0.45, [-2.2, 1.9, 13], [-5.6, 1.5, 6.5]], gate: [0.4, [2, 2, 19], [-2.4, 1.6, 9]],
  veg: [0.44, [-7.3, 3.4, -9.1], [-7.6, 0.5, -2]], side: [0.6, [9, 3, 7], [-3, 1.8, 3.6]], sunset: [0.725, [7.5, 9.5, 23], [-3.6, 1.6, 5]],
  night: [0.93, [5, 7, 21], [-4, 1.5, 6]], pond: [0.4, [-6, 4, -9], [-20, -0.6, -24]], tree: [0.42, [20, 9, 8], [4, 1, -14]],
  hero: [0.42, [1.5, 1.3, -2.8], [0, 0.95, 0], 0], back: [0.42, [-1.6, 1.3, 3], [0, 0.95, 0], 0],
  portrait: [0.42, [0.75, 1.6, -1.15], [0, 1.4, 0], 0], walk: [0.42, [3.4, 1.3, 0.6], [0, 0.9, 0], 1.37], run: [0.42, [3.4, 1.3, 0.6], [0, 0.9, 0], 1.5, 'run'],
  chop: [0.42, [2.6, 1.5, 1.6], [0, 1, 0.4], 0, 'chop'], carry: [0.42, [-2, 1.6, 2.6], [0, 0.95, 0], 0.9, 'carry'], wall: [0.42, [0, 0, 0], [0, 0, 0], 0, 'wall'], eaves: [0.42, [0, 0, 0], [0, 0, 0], 0, 'eaves'],
  grass: [0.42, [8, 1.1, 14], [2, 0.2, 9]], hearth: [0.44, [10, 6, -20], [20, 6, -36]], face: [0.45, [4.4, 1.6, 14.6], [1.5, 0.95, 12]],
  clothes: [0.42, [0, 0, 0], [0, 0, 0], 0, 'clothes'], outfits: [0.42, [0, 0, 0], [0, 0, 0], 0, 'outfits'],
  'crops-0': [0.42, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow0'], 'crops-1': [0.42, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow1'], 'crops-2': [0.42, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow2'],
  'crops-3': [0.42, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow3'], 'crops-4': [0.42, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow4'], 'crops-night': [0.93, [-9.6, 3, -4.7], [-7.4, 0.3, -1.8], null, 'grow4'],
  pour: [0.42, [-9.4, 1.6, -3.9], [-7.8, 0.7, -2], null, 'pour'], planting: [0.42, [-9.4, 2.7, -5.2], [-7.7, 0.6, -2], null, 'plant'], watered: [0.42, [-9.4, 2.7, -5.2], [-7.7, 0.6, -2], null, 'water'], pick: [0.42, [-9.4, 2.7, -5.2], [-7.7, 0.6, -2], null, 'pick'],
  strip: [0.42, [0, 0, 0], [0, 0, 0], null, 'strip'],
  fire: [0.44, [16.6, 6.4, -30.4], [20, 5.9, -36]], fireclose: [0.44, [18.4, 6.9, -33.2], [20, 6.1, -36]], firenight: [0.93, [16.6, 6.4, -30.4], [20, 5.9, -36]], warm: [0.44, [0, 0, 0], [0, 0, 0], 0, 'warm'], warmnight: [0.93, [0, 0, 0], [0, 0, 0], 0, 'warm'],
  crystal: [0.45, [16.5, 7.5, -27], [20, 7, -36]], pondlow: [0.4, [-9.5, 0.6, -14], [-21, -0.3, -26]], pondhigh: [0.5, [-8, 15, -8], [-20.5, -1, -24.5]], pondsunset: [0.725, [-31, 2.4, -32], [-18, -0.4, -23]], pondnight: [0.93, [-31, 2.6, -17.5], [-16, -0.2, -25.5]],
  pondasleep: [0.4, [-6, 4, -9], [-20, -0.6, -24], null, 'asleep'], shore: [0.44, [-11.6, 0.9, -16.6], [-15.2, -0.7, -20.4]], pondfar: [0.4, [2, 9, 2], [-14, 0, -20]], toes: [0.42, [0, 0, 0], [0, 0, 0], 0, 'toes'], mirror: [0.44, [-19.5, 1.7, -25.5], [-13.6, -0.3, -18.6], 0, 'mirror'],
}
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.setDefaultTimeout(90000)
let errors = 0
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) { errors++; console.log(m.type(), m.text().slice(0, 1200)) } })
p.on('pageerror', (e) => { errors++; console.log('PAGE ERROR', e.message) })
await p.addInitScript(() => { try { localStorage.clear() } catch {} })
const open = async (q) => {
  await p.goto(`http://localhost:${process.env.PORT ?? 5199}/` + q)
  await p.waitForFunction(() => window.game)
  await p.evaluate(() => {
    const g = window.game
    g.renderer.setAnimationLoop(null)
    g.t = 100
    g.renderer.setPixelRatio(1); g.renderer.setSize(1280, 720, false)
    g.lookAt.fit()
    g.run = (s) => { for (let i = 0; i < s * 30; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
  })
}
const snap = async (n) => {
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
const strips = async () => {
  await p.evaluate(() => {
    const g = window.game
    document.getElementById('play').click()
    g.run(0.5)
    g.ink = document.createElement('canvas').getContext('2d')
    g.bare = () => {
      for (const o of g.scene.children) {
        let keep = o === g.player.group || o === g.sky.group || o.isLight
        o.traverse((c) => { keep ||= (c.geometry?.attributes.color?.count ?? 0) > 40000 && c.receiveShadow })
        if (!keep) o.visible = false
      }
    }
  })
  for (const name of (process.env.STRIP ?? 'walk,run,stop,turn,slope,carry,chop,plant,water,harvest,pet,lay,light,pickup').split(',')) {
    const d = await p.evaluate(async (name) => {
      const g = window.game, q = g.player.pos, W = 190, H = 300, N = 10, key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c }))
      const walking = ['walk', 'run', 'stop', 'turn', 'slope', 'carry'].includes(name), tick = (s) => { for (let i = 0; i < Math.round(s * 60); i++) { g.t += 1 / 60; g.step(1 / 60, g.t) } }
      let every = { walk: 0.066, run: 0.05, stop: 0.066, turn: 0.066, slope: 0.066, carry: 0.066 }[name]
      name === 'slope' ? q.set(14, 0, -28) : q.set(16, 0, 6)
      g.player.carry(name === 'carry' ? 4 : 0)
      g.cam(name === 'slope' ? Math.atan2(14 - 20, -28 + 36) : 2.6 + Math.PI, 0.4, 9)
      g.player.group.rotation.y = 2.6; g.player.face(q.x + Math.sin(2.6), q.z + Math.cos(2.6))
      tick(1)
      if (walking) {
        if (name === 'run') key('keydown', 'ShiftLeft')
        key('keydown', 'KeyW'); tick(name === 'slope' ? 0.5 : 1.2)
        if (name === 'stop') key('keyup', 'KeyW')
        if (name === 'turn') { key('keyup', 'KeyW'); key('keydown', 'KeyS') }
      } else if (name.startsWith('idle')) {
        const { IDLES } = await import('/src/game/moves.ts')
        g.player.animator.actions.play('idle', IDLES[+name.slice(4)])
        every = IDLES[+name.slice(4)].length / N
      } else {
        const { MOVES } = await import('/src/game/moves.ts')
        g.player.act(name)
        every = Math.min(MOVES[name].length, 3) / N
      }
      const x = g.ink, c = x.canvas, v = g.renderer.domElement
      c.width = W * N; c.height = H * 2
      g.renderer.setSize(W, H, false); g.camera.aspect = W / H; g.camera.fov = 30; g.camera.updateProjectionMatrix()
      for (let i = 0; i < N; i++) {
        tick(every)
        const a = g.player.group.rotation.y, s = Math.sin(a), k = Math.cos(a)
        g.bare()
        for (const [row, ex, ez] of [[0, k * 4.2, -s * 4.2], [1, -s * 4.2 + k, -k * 4.2 - s]]) {
          g.view([q.x + ex, q.y + 1.15, q.z + ez], [q.x, q.y + 0.86, q.z])
          g.renderer.render(g.scene, g.camera)
          x.drawImage(v, i * W, row * H)
        }
      }
      for (const k of ['KeyW', 'KeyS', 'ShiftLeft']) key('keyup', k)
      return c.toDataURL('image/png')
    }, name)
    writeFileSync(`${out}/strip-${name}.png`, Buffer.from(d.split(',')[1], 'base64'))
  }
}
if (which === 'play') {
  await open('')
  await p.evaluate(() => window.game.run(0.5)); await snap('play-1-title')
  await p.click('#play')
  await p.evaluate(() => window.game.run(1)); await snap('play-1-who')
  await p.locator(`#choose input[value=${process.env.WHO ?? 'sister'}]`).check(); await p.fill('#choose [name=name]', ' Kim  KM ')
  await p.evaluate(() => window.game.run(1)); await snap('play-1-chosen')
  await p.click('#choose button'); await p.evaluate(() => window.game.run(3)); await snap('play-2-lamp')
  const act = (...a) => p.evaluate(async (list) => {
    const g = window.game, { fromYard } = await import('/src/world/terrain.ts'), key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c }))
    for (const a of list) {
      if (typeof a === 'number') { g.run(a); continue }
      if (a === 'use') { key('keydown', 'KeyE'); key('keyup', 'KeyE'); continue }
      if (a[0] === '#') { document.querySelector(a).click(); continue }
      const [x, z] = a.split(',').map(Number), t = fromYard(x, z)
      for (let i = 0; i < 900; i++) { const dx = t.x - g.player.pos.x, dz = t.z - g.player.pos.z; if (Math.hypot(dx, dz) < 0.35) break; g.cam(Math.atan2(-dx, -dz), 0.3, 8); if (!i) key('keydown', 'KeyW'); g.run(1 / 30) }
      key('keyup', 'KeyW'); g.run(0.3)
    }
    return g.opening.steps.step
  }, a)
  const steps = []
  steps.push(await act('#skip', 2.5, '0.4,-1', 'use', 3, '#clothes .done', 1)); await snap('play-2-dressed')
  steps.push(await act('0.6,1.2', 'use', 5)); await snap('play-2-dark')
  steps.push(await act('-1.5,4.7', '-3.1,5.3', '-4.9,3.6', '0.6,4.4', '0.6,3.3', 'use', 5, '-0.7,0', '-1.3,-0.5', 'use', 9)); await snap('play-2-parted')
  steps.push(await act(5, '-0.6,-0.9', 'use', 0.3)); steps.push(await act('use', 5, '0.6,1.2', 'use', 4, '1.2,5.5', '2.45,8.6')); await snap('play-2-glow')
  console.log('opening:', steps.join(' '))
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
  await p.evaluate(() => window.game.run(4.8)); await snap('play-3-wave')
  await p.evaluate(() => window.game.run(9)); await snap('play-4-after')
  console.log(JSON.stringify(await p.evaluate(() => window.game.state())))
} else for (const n of which.split(',')) {
  const [t, eye, at, walk, pose] = VIEWS[n]
  await open((pose === 'asleep' ? '?step=done&time=' : '?lit&time=') + t)
  if (pose === 'strip') { await strips(); continue }
  console.log(n, await p.evaluate(([e, l, walk, pose]) => {
    const g = window.game, q = g.player.pos
    g.run(1.2)
    if (pose === 'carry') g.player.carry(4)
    if (pose === 'run') dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
    if (pose === 'chop') { g.player.act('chop'); for (let i = 0; i < 12; i++) { g.t += 1 / 30; g.step(1 / 30, g.t) } }
    if (pose === 'wall' || pose === 'eaves') { document.getElementById('play').click(); pose === 'wall' ? q.set(-4.6, 0, 8.6) : q.set(-4.25, 0, 6.9); g.cam(Math.PI + 0.5, 0.4, 9); g.run(2); g.draw(); return 'game camera, ' + g.camera.position.distanceTo(q).toFixed(1) + ' m away' }
    if (pose === 'clothes') { document.getElementById('play').click(); g.run(0.2); document.getElementById('dress').click(); document.querySelector('#clothes .surprise').click(); g.run(2); return 'game camera' }
    if (pose === 'outfits') {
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
    if (pose?.startsWith('grow')) {
      const f = g.farm.garden, ids = ['radish', 'carrot', 'strawberry', 'cabbage', 'sunflower', 'pumpkin'], part = [0, 0.3, 0.55, 0.85, 1.001][+pose[4]]
      for (let k = 0; k < 9; k++) { f.advance(9); for (let i = 0; i < 12; i++) f.harvest(i) }
      const plan = Array.from({ length: 12 }, (_, i) => ({ i, id: ids[i % 6], t: (f.crop(ids[i % 6]).time * part) / 0.5 })).sort((a, b) => b.t - a.t)
      plan.forEach((c, k) => { f.plant(c.i, c.id); f.advance(c.t - (plan[k + 1]?.t ?? 0)) })
      g.run(1)
    }
    if (['plant', 'water', 'pick', 'pour'].includes(pose)) {
      document.getElementById('play').click()
      const f = g.farm.garden, s = g.farm.spots, i = pose === 'pick' ? 6 : 5, press = () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })) }
      if (pose === 'pick') g.farm.garden.advance(0.03)
      q.set(s[i].x + (s[i + 4].x - s[i].x) / 2, 0, s[i].z + (s[i + 4].z - s[i].z) / 2)
      g.player.face(s[i].x, s[i].z); g.run(0.6); press(); g.run(pose === 'plant' ? 1.3 : pose === 'pick' ? 1.9 : 2.2)
      if (pose === 'water' || pose === 'pour') { press(); g.run(pose === 'pour' ? 1.1 : 1.7) }
      e[3] = JSON.stringify([g.state(), f.toJSON().plots[i]])
    }
    if (pose === 'warm') { document.getElementById('play').click(); q.set(g.hearth.x - 1.9, 0, g.hearth.z + 4.2); g.cam(-0.5, 0.25, 6); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); g.run(2.2); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); g.run(0.6); g.draw(); return JSON.stringify({ from: Math.hypot(q.x - g.hearth.x, q.z - g.hearth.z).toFixed(2), up: (q.y - g.hearth.y0).toFixed(2) }) }
    if (pose === 'mirror') { q.set(-13.4, 0, -18.4); g.run(0.6); g.view(e, l); g.draw(); return 'the player seen from across the water' }
    if (pose === 'toes') { document.getElementById('play').click(); q.set(-12.2, 0, -17); g.cam(0.75, 0.32, 6); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); g.run(2.2); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); g.run(0.5); g.renderer.info.autoReset = false; g.renderer.info.reset(); g.draw(); return `player at ${q.x.toFixed(2)}, ${q.z.toFixed(2)}: ${g.renderer.info.render.triangles} triangles, ${g.renderer.info.render.calls} calls` }
    if (walk) { document.getElementById('play').click(); g.cam(0, 0.4, 9); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); g.run(walk) }
    if (walk !== null) { e = [e[0] + q.x, e[1] + q.y, e[2] + q.z]; l = [l[0] + q.x, l[1] + q.y, l[2] + q.z] }
    g.view(e, l)
    g.renderer.info.autoReset = false; g.renderer.info.reset(); g.draw()
    return `${e[3] ?? ''} ${g.renderer.info.render.triangles} triangles, ${g.renderer.info.render.calls} calls`
  }, [eye, at, walk ?? null, pose]))
  const sheet = await p.evaluate(() => window.game.sheet)
  if (sheet) writeFileSync(`${out}/${n}.png`, Buffer.from(sheet.split(',')[1], 'base64'))
  else await snap(n)
}
console.log('errors:', errors)
await b.close()
