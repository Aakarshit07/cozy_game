import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , picture] = process.argv, LIMITS = { tilt: 3, slide: 3, jerk: 30 }
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
p.setDefaultTimeout(90000)
p.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1 })
await p.goto('http://localhost:5199/?lit&time=0.42')
await p.waitForFunction(() => window.game)
const { rows, pic } = await p.evaluate(async (picture) => {
  const g = window.game, T = await import('/src/world/terrain.ts'), V = g.camera.position.constructor, el = g.renderer.domElement
  g.renderer.setAnimationLoop(null)
  document.getElementById('play').click()
  let t = 100
  const go = (dt) => { t += dt; g.step(dt, t) }, key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code }))
  const point = (type, x) => el.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: 300, pointerId: 1, bubbles: true, isPrimary: true, buttons: 1 }))
  const ROUTES = {
    'out of the door': { at: [0, 3.6], face: Math.PI, keys: ['KeyW'], s: 2.4 },
    'along the front': { at: [-3, 4], face: Math.PI, keys: ['KeyD'], s: 2.4 },
    'along the back': { at: [3.6, -3.4], face: 0, keys: ['KeyA'], s: 2.4 },
    'round the house': { at: [5.4, 0], face: 0, keys: ['KeyW'], turn: -0.55, s: 9 },
    'yard, looking around': { at: [2, 6.5], face: 0, keys: ['KeyW'], sweep: 1.6, s: 5 },
    'low by the wall': { at: [2.6, 4], face: 0, keys: ['KeyA'], sweep: 2.2, s: 4, pitch: 0.2, dist: 6 },
    'open field, running': { world: [18, 14], face: 1, keys: ['KeyW', 'ShiftLeft'], s: 4 },
  }
  const big = document.createElement('canvas'), ink = big.getContext('2d'), names = Object.keys(ROUTES), rows = {}
  big.width = 1600; big.height = 250 * names.length
  if (picture) { g.renderer.setPixelRatio(1); g.renderer.setSize(400, 250, false); g.lookAt.fit(); g.camera.aspect = 1.6; g.camera.updateProjectionMatrix() }
  for (const [line, name] of names.entries()) {
    const o = ROUTES[name], w = o.world ? { x: o.world[0], z: o.world[1] } : T.fromYard(...o.at), yaw = T.COTTAGE.turn + o.face, pitch = o.pitch ?? 0.46, dist = o.dist ?? 12
    g.player.place(w.x, w.z, yaw + Math.PI); g.cam(yaw, pitch, dist)
    for (let i = 0; i < 90; i++) go(1 / 60)
    let x = 400, tilt = 0, slide = 0, jerk = 0, was = null
    point('pointerdown', x)
    for (const k of o.keys) key('keydown', k)
    const N = Math.round(o.s * 60)
    for (let i = 0; i < N; i++) {
      const dt = [1, 1, 1.4, 0.8, 1, 0.9, 1.9, 1][i % 8] / 60, rate = o.turn ?? (o.sweep ? Math.sin(i / 25) * o.sweep : 0)
      if (rate) point('pointermove', x += (rate * dt) / 0.005)
      go(dt)
      const q = g.player.pos, e = new V().copy(g.camera.position).sub(q), d = Math.hypot(e.x, e.y - 1.5, e.z), look = g.camera.getWorldDirection(new V())
      const turn = was ? Math.acos(Math.min(1, look.dot(was.look))) / dt : 0
      if (i > 3) { tilt = Math.max(tilt, Math.abs(Math.asin((e.y - 1.5) / d) - pitch)); slide = Math.max(slide, Math.abs(d - was.d) / dt); jerk = Math.max(jerk, Math.abs(turn - was.turn)) }
      was = { d, look, turn }
      if (picture && i % Math.floor(N / 4) === Math.floor(N / 8) && i < N - N / 16) { g.draw(); ink.drawImage(el, Math.floor(i / Math.floor(N / 4)) * 400, line * 250) }
    }
    for (const k of o.keys) key('keyup', k)
    point('pointerup', x)
    rows[name] = { tilt: +(tilt * 57.3).toFixed(1), slide: +slide.toFixed(1), jerk: +(jerk * 57.3).toFixed(0) }
  }
  return { rows, pic: picture && big.toDataURL('image/jpeg', 0.9) }
}, !!picture)
console.log('degrees the view tilts by itself, metres a second it slides in or out, degrees a second it jerks')
console.table(rows)
for (const [name, r] of Object.entries(rows)) for (const k in LIMITS) if (r[k] > LIMITS[k]) { console.log(`TOO MUCH ${name}: ${k} ${r[k]} is over ${LIMITS[k]}`); process.exitCode = 1 }
if (picture) writeFileSync(picture, Buffer.from(pic.split(',')[1], 'base64'))
await b.close()
