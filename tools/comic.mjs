import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const [, , out = 'src/assets/comic', which = '1,2,3,4,5,6'] = process.argv
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const p = await b.newPage({ viewport: { width: 960, height: 720 } })
p.setDefaultTimeout(90000)
p.on('pageerror', (e) => { console.log('PAGE ERROR', e.message); process.exitCode = 1 })
await p.goto(`http://localhost:${process.env.PORT ?? 5199}/?time=0.752`)
await p.waitForFunction(() => window.game)
await p.evaluate(async () => {
  const g = window.game
  const [{ Player }, { LOOKS }, { wardrobe }, { fromYard, ground, COTTAGE, HEARTH }, { mist }] = await Promise.all(['game/player', 'game/people', 'game/clothes', 'world/terrain', 'world/mist'].map((m) => import(`/src/${m}.ts`)))
  g.renderer.setAnimationLoop(null)
  g.renderer.setPixelRatio(1); g.renderer.setSize(960, 720, false); g.lookAt.fit()
  g.camera.aspect = 4 / 3; g.camera.updateProjectionMatrix()
  const T = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /deps\/three\.js/.test(n)))
  const Group = g.player.group.constructor, still = g.player.pos.clone().set(0, 0, 0)
  LOOKS.mother = { hair: { piece: 'bun', dyes: ['violet'] }, skin: { piece: 'round-face', dyes: ['cream'] }, top: { piece: 'dress', dyes: ['sage', 'linen'] }, bottom: { piece: 'trousers', dyes: ['stone'] }, feet: { piece: 'laced', dyes: ['walnut', 'linen'] } }
  LOOKS.father = { hair: { piece: 'crop', dyes: ['scarlet'] }, skin: { piece: 'long-face', dyes: ['cream'] }, outer: { piece: 'waistcoat', dyes: ['walnut', 'linen'] }, top: { piece: 'jumper', dyes: ['ochre', 'rust'] }, bottom: { piece: 'breeches', dyes: ['stone', 'linen'] }, feet: { piece: 'boots', dyes: ['walnut'] } }
  const people = Object.fromEntries(Object.keys(LOOKS).map((k) => { const it = new Player(true); it.rig.dress(wardrobe.look(LOOKS[k])); it.rig.axe.visible = false; it.group.visible = false; g.scene.add(it.group); return [k, it] }))
  g.scene.children.filter((c) => c instanceof Group && c !== g.player.group && c.children[0]?.children.length > 8 && !Object.values(people).some((q) => q.group === c)).forEach((c) => { c.userData.extra = true })
  g.t = 100
  g.cottage.set('roof', 'whole'); g.cottage.set('bench window', 'whole')
  const props = new Group()
  g.scene.add(props)
  const paint = (color) => new T.MeshLambertMaterial({ color, side: T.DoubleSide }), turned = (points, color, x, y, z, parent = props) => { const m = new T.Mesh(new T.LatheGeometry(points.map(([a, b]) => new T.Vector2(a, b)), 28), paint(color)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m }
  g.stew = () => {
    const c = fromYard(-2.34, 0.18), y = 0.885
    turned([[0, 0], [0.13, 0], [0.19, 0.06], [0.2, 0.17], [0.17, 0.22], [0.19, 0.24]], '#57505a', c.x, y, c.z)
    turned([[0, 0], [0.17, 0]], '#c9743a', c.x, y + 0.19, c.z)
    for (const a of [0.6, 2.1, 3.7, 5.3]) { const x = c.x + Math.cos(a) * 0.38, z = c.z + Math.sin(a) * 0.38; turned([[0, 0], [0.06, 0], [0.1, 0.05], [0.09, 0.05], [0.05, 0.015], [0, 0.015]], '#efe3cb', x, y, z); turned([[0, 0], [0.085, 0]], '#c9743a', x, y + 0.038, z) }
  }
  g.basket = () => {
    const c = fromYard(0.3, 0.35)
    turned([[0, 0.02], [0.25, 0.02], [0.33, 0.36], [0.35, 0.38], [0.33, 0.4], [0.3, 0.38], [0.23, 0.05]], '#b98a4e', c.x, 0.13, c.z)
    for (const h of [0.1, 0.2, 0.3]) { const r = 0.255 + h * 0.23, m = new T.Mesh(new T.TorusGeometry(r, 0.018, 6, 30).rotateX(Math.PI / 2), paint('#8d6536')); m.position.set(c.x, 0.13 + h, c.z); props.add(m) }
  }
  g.shoot = ({ at, look, focus, cast = [], outside, region, home, night, props: things = [], cosy, ink = 1, tone, shine, frames = 75 }) => {
    for (const q of Object.values(people)) q.group.visible = false
    g.player.group.visible = false
    g.scene.traverse((o) => { if (o.userData.extra) o.visible = false })
    g.indoors.away(!!outside)
    g.t += 1
    for (let i = 0; i < 6; i++) g.step(1 / 30, g.t += 1 / 30)
    g.player.group.visible = false
    g.scene.traverse((o) => { if (o.userData.extra) o.visible = false })
    for (const [name, x, z, turn, size = 1, pose = {}, world] of cast) {
      const q = people[name], w = world ? { x, z } : fromYard(x, z)
      q.place(w.x, w.z, turn + (world ? 0 : COTTAGE.turn))
      q.group.visible = true
      q.group.scale.setScalar(size)
      q.interest = pose.see ? (([sx, sy, sz]) => { const s = world ? { x: sx, z: sz } : fromYard(sx, sz); return { x: s.x, y: sy, z: s.z } })(pose.see) : null
      for (let i = 0; i < frames; i++) q.update(1 / 30, g.t + i / 30, still, 0, false, [])
      for (const [k, [ax, ay, az, e]] of Object.entries(pose.arms ?? {})) { q.rig.arms[k].rotation.set(ax, ay, az); q.rig.elbows[k].rotation.x = e }
      if (pose.lean) q.rig.body.rotation.x = pose.lean
      if (pose.head) q.rig.head.rotation.set(...pose.head)
      if (pose.mood) { q.rig.express(pose.mood); for (let i = 0; i < 20; i++) q.rig.settle(1 / 30) }
      for (const e of q.rig.eyes) e.scale.y = 1
    }
    props.clear()
    for (const make of things) g[make]()
    if (region) { mist.uC.value.set(region[0], region[1]); mist.uR.value = region[2] }
    if (home !== undefined) mist.uHome.value.z = home
    const e = outside === 'world' ? { x: at[0], z: at[2] } : fromYard(at[0], at[2]), l = outside === 'world' ? { x: look[0], z: look[2] } : fromYard(look[0], look[2])
    if (outside) g.view([e.x, at[1], e.z], [l.x, look[1], l.z])
    else { g.camera.position.set(e.x, at[1], e.z); g.camera.lookAt(l.x, look[1], l.z); g.camera.updateMatrixWorld(true) }
    if (shine) { g.cottage.update(1, shine, 1) }
    g.lookAt.focus.value = focus ?? Math.hypot(e.x - l.x, e.z - l.z)
    g.draw()
    return g.ink(g.renderer.domElement, ink, tone)
  }
  g.ink = (from, ink, tone) => {
    const W = 800, H = 600, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })
    c.width = W; c.height = H
    x.drawImage(from, 0, 0, W, H)
    const src = x.getImageData(0, 0, W, H), d = src.data, out = x.createImageData(W, H), o = out.data, L = new Float32Array(W * H)
    for (let i = 0; i < W * H; i++) L[i] = Math.log(6 + d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, a = (dx, dy) => L[Math.min(H - 1, Math.max(0, j + dy)) * W + Math.min(W - 1, Math.max(0, i + dx))]
      const gx = a(1, -1) + 2 * a(1, 0) + a(1, 1) - a(-1, -1) - 2 * a(-1, 0) - a(-1, 1), gy = a(-1, 1) + 2 * a(0, 1) + a(1, 1) - a(-1, -1) - 2 * a(0, -1) - a(1, -1)
      const line = Math.min(1, Math.max(0, (Math.hypot(gx, gy) - 0.75) / 1.1)) * 0.82 * ink
      const lum = (d[k * 4] * 0.3 + d[k * 4 + 1] * 0.59 + d[k * 4 + 2] * 0.11) / 255, bands = 7, step = lum * bands, low = Math.floor(step), f = step - low, flat = (low + Math.min(1, Math.max(0, (f - 0.35) / 0.3))) / bands, gain = lum > 0.01 ? (0.35 * lum + 0.65 * flat) / lum : 1
      for (let n = 0; n < 3; n++) { const ink3 = [44, 30, 34][n], t = tone ? tone[n] : 1; o[k * 4 + n] = Math.min(255, (d[k * 4 + n] * gain * 1.06 + 6) * t) * (1 - line) + ink3 * line }
      o[k * 4 + 3] = 255
    }
    x.putImageData(out, 0, 0)
    return c.toDataURL('image/jpeg', 0.88)
  }
  g.stuff = { HEARTH, COTTAGE, ground, fromYard, mist }
})
const old = `data:image/jpeg;base64,${readFileSync('src/assets/gathering.jpg').toString('base64')}`
const SHOTS = {
  1: () => p.evaluate(async (url) => { const i = new Image(); i.src = url; await i.decode(); return window.game.ink(i, 0.8, [1.16, 1.12, 1.08]) }, old),
  2: () => p.evaluate(() => window.game.shoot({ at: [2.05, 1.95, 0.55], look: [-2.2, 0.98, 0.06], props: ['stew'], frames: 40, cast: [
    ['father', -2.72, -0.72, 0.75, 1.15, { see: [-2, 1.2, 0.8] }], ['mother', -1.75, -0.78, 0.25, 1.08, { see: [-2.3, 1.1, 0.8], arms: { 0: [-0.95, 0, 0, -0.5], 1: [-0.95, 0, 0, -0.5] } }],
    ['sister', -2.78, 0.86, 1.2, 1, { see: [-1.9, 1.35, 0.5] }], ['brother', -1.9, 0.98, 1.9, 1, { see: [-1.2, 1.2, -0.2], arms: { 1: [-1.1, 0, 0, -0.7] } }]] })),
  3: () => p.evaluate(() => window.game.shoot({ at: [0.35, 1.45, 4], look: [0.3, 0.86, -0.4], props: ['basket'], cast: [['sister', -0.5, 0.1, 0.55, 1, { see: [0.9, 1.35, 1.2], arms: { 1: [-0.75, 0, 0.35, -0.05], 0: [0.1, 0, -0.5, -1.2] }, mood: 'cross' }], ['brother', 1.1, 0.05, -0.3, 1, { see: [0.4, 1.05, 2.2], arms: { 0: [-0.5, 0, 0, -1.5], 1: [-0.5, 0, 0, -1.5] } }]] })),
  4: () => p.evaluate(() => { const g = window.game, { COTTAGE } = g.stuff; return g.shoot({ outside: true, at: [10, 6.5, 25], look: [2, 3.4, -4], home: 9.5, region: [COTTAGE.x, COTTAGE.z, -20], shine: 1, tone: [0.98, 0.98, 1.02] }) }),
  5: () => p.evaluate(() => { const g = window.game, { HEARTH, ground } = g.stuff, y = ground(HEARTH.x, HEARTH.z); return g.shoot({ outside: 'world', at: [HEARTH.x - 4, y + 1.5, HEARTH.z + 11], look: [HEARTH.x, y + 2.7, HEARTH.z], home: -20, region: [HEARTH.x, HEARTH.z, -20], tone: [0.82, 0.86, 0.95] }) }),
  6: () => p.evaluate(() => window.game.shoot({ outside: 'world', at: [2.6, 2, 16.3], look: [1.5, 1.15, 12], home: -20, tone: [0.95, 0.96, 1.02], cast: [['sister', 1.2, 12, 1.35, 1, { head: [0.2, -0.35, -0.12], arms: { 0: [-1.15, -0.5, 0, -0.9], 1: [-1.15, 0.5, 0, -0.9] } }, true], ['brother', 1.64, 11.95, -1.2, 1.02, { head: [0.25, 0.3, 0.12], arms: { 0: [-1.0, -0.5, 0, -1], 1: [-1.0, 0.5, 0, -1] } }, true]] })),
}
for (const n of which.split(',')) { writeFileSync(`${out}/${n}.jpg`, Buffer.from((await SHOTS[n]()).split(',')[1], 'base64')); console.log('took', n) }
await b.close()
