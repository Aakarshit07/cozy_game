import * as THREE from 'three'
import { lambert, misty, softLeaf } from './mist'
import { COTTAGE, fromYard, height, rng } from './terrain'
import { BLOCK, Bits, box, mesh, pick } from './bits'
import { bloomMat, leafGeometry, roseGeometry } from './cottage'
import { sprigCard, sprigMaterial } from './leaves'
import type { Circle } from './plants'

const LEAVES = ['#6d9a4e', '#7fa850', '#5c8a4c', '#94b554']
/** All positions here are measured from the cottage: x along its front, z out from the door. */
export const GATE = { x: 2.45, z: 7.5, w: 2.3 }

type Rail = { from: { x: number; z: number }; to: { x: number; z: number } }

export function makeYard(lampGlass: THREE.Material) {
  const g = new THREE.Group(), r = rng(303), solids: Circle[] = []
  const y = (x: number, z: number) => { const w = fromYard(x, z); return height(w.x, w.z) }
  const solid = (x: number, z: number, rad: number) => solids.push({ ...fromYard(x, z), r: rad })
  const wood = lambert({ color: '#a37c54' }), dark = lambert({ color: '#7a5c42' }), iron = lambert({ color: '#55565a' }), clay = lambert({ color: '#c0714e' })
  const planks = new Bits(box(1, 1, 1, 0.14, 1), lambert({})), stones = new Bits(new THREE.IcosahedronGeometry(0.5, 2), lambert({}))
  const leaves = new Bits(sprigCard(0.28), sprigMaterial('ivy')), veg = new Bits(leafGeometry(), softLeaf(misty(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 'yardleaf'))
  const roses = new Bits(roseGeometry(), bloomMat())
  const rock = (x: number, z: number, s: [number, number, number], dy = 0) => stones.add([x, y(x, z) + dy, z], [0, r() * 6.28, 0], s, pick(r, ['#c9b592', '#b9a9a4', '#c4ae82', '#aba0aa']), 0.92 + r() * 0.16)

  // ── a crooked picket fence; the storm pushed one stretch over
  const TIMBER = ['#8d7050', '#9a7a56', '#80664a', '#a38660']
  const rails: Rail[] = []
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    rails.push({ from: fromYard(x0, z0), to: fromYard(x1, z1) })
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.round(len / 0.3), posts = 5
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, gy = y(x, z)
      const blown = z0 === z1 && x < -4.1 && x > -5.9
      // split logs on stout posts, no two alike
      if (i % posts === 0 || i === n) planks.add([x, gy + 0.42, z + (blown ? 0.15 : 0)], [blown ? 0.5 : (r() - 0.5) * 0.14, a + (r() - 0.5) * 0.4, (r() - 0.5) * 0.14], [0.17, 1.05 + r() * 0.16, 0.16], pick(r, TIMBER), 0.95 + r() * 0.1)
      if (i % posts === 0 && i < n) {
        const m = Math.min(posts, n - i), cx = x + (((x1 - x0) / n) * m) / 2, cz = z + (((z1 - z0) / n) * m) / 2
        for (const ry of [0.36, 0.7]) planks.add([cx + 0.02, y(cx, cz) + (blown && ry > 0.5 ? 0.16 : ry) + (r() - 0.5) * 0.05, cz + 0.08 * Math.cos(a)], [(r() - 0.5) * 0.3, a, (r() - 0.5) * 0.09 + (blown ? 0.1 : 0)], [(len / n) * m + 0.22, 0.1 + r() * 0.03, 0.07], pick(r, TIMBER), 0.95 + r() * 0.12)
      }
    }
  }
  const L = -7.4, R = 7.6, F = GATE.z, gl = GATE.x - GATE.w / 2, gr = GATE.x + GATE.w / 2
  fence(L, F, gl, F)
  fence(gr, F, R, F)
  fence(L, F, L, -1.5)
  fence(R, F, R, -0.5)

  // ── the garden gate: a wooden arch lost under roses
  const archY = y(GATE.x, F)
  for (const s of [-1, 1]) for (const d of [-0.28, 0.28]) planks.add([GATE.x + s * (GATE.w / 2 - 0.05), archY + 1.05, F + d], [0, 0, (r() - 0.5) * 0.03], [0.13, 2.2, 0.13], '#8f7150')
  const bow = (a: number, rad: number): [number, number] => [GATE.x + Math.cos(a) * (GATE.w / 2 - 0.05) * rad, archY + 2.05 + Math.sin(a) * 0.78 * rad]
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI, [ax, ay] = bow(a, 1)
    for (const d of [-0.28, 0.28]) planks.add([ax, ay, F + d], [0, 0, Math.atan2(Math.cos(a) * 0.78, -Math.sin(a) * 1.1)], [0.48, 0.1, 0.1], '#8f7150')
    planks.add([ax, ay, F], [0, 0, Math.atan2(Math.cos(a) * 0.78, -Math.sin(a) * 1.1)], [0.08, 0.07, 0.72], '#9c7c58')
  }
  const blossom = ['#ec7688', '#f3a0a2', '#e2566f', '#f7c3b4']
  for (let i = 0; i < 420; i++) {
    const t = r(), side = r() < 0.5 ? -1 : 1
    let px: number, py: number, n: THREE.Vector3
    if (t < 0.58) {
      const a = r() * Math.PI
      ;[px, py] = bow(a, 0.96 + r() * 0.22)
      n = new THREE.Vector3(Math.cos(a), Math.sin(a) + 0.2, (r() - 0.5) * 2)
    } else {
      px = GATE.x + side * (GATE.w / 2 - 0.05 + (r() - 0.4) * 0.28)
      py = archY + r() * 2.15
      n = new THREE.Vector3(side * r(), 0.3, (r() - 0.5) * 2)
    }
    n.normalize()
    const p = new THREE.Vector3(px, py, F + n.z * (0.3 + r() * 0.14))
    leaves.stick(p, n, r() * 6.28, 0.8 + r() * 0.7, pick(r, LEAVES), 0.8 + r() * 0.42)
    if (r() < 0.34) roses.stick(p.addScaledVector(n, 0.08), n, r() * 6, 0.8 + r() * 0.6, pick(r, blossom))
  }
  solid(gl, F, 0.35)
  solid(gr, F, 0.35)

  // ── stepping stones from the gate to the door
  for (let i = 0; i < 10; i++) {
    const t = i / 9, x = 0.6 + (GATE.x - 0.6) * t * t + Math.sin(i * 2.3) * 0.13, z = 3.5 + (F + 0.6 - 3.5) * t
    rock(x, z, [0.62 + r() * 0.16, 0.1, 0.5 + r() * 0.12], 0.0)
  }

  // ── vegetable patch
  const soil = lambert({ color: '#7a6452' }), bx = -4.9, bz = 5.2
  for (let row = 0; row < 3; row++) {
    const z = bz - 1.05 + row * 1.02
    const m = mesh(new THREE.CapsuleGeometry(0.31, 2.7, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.5, 1), soil, bx, y(bx, z) + 0.02, z)
    g.add(m)
    for (let i = 0; i < 6; i++) {
      const x = bx - 1.3 + i * 0.52, gy = y(x, z) + 0.17
      if (row === 0) { // cabbages
        for (let k = 0; k < 15; k++) {
          const a = k * 2.4, d = 0.03 + k * 0.0095, up = 1.5 - k * 0.085
          const n = new THREE.Vector3(Math.cos(a), up, Math.sin(a)).normalize()
          veg.stick(new THREE.Vector3(x + Math.cos(a) * d, gy + 0.12 - k * 0.005, z + Math.sin(a) * d), n, -a, 1.55, pick(r, ['#a9bd8c', '#98ae80', '#bccb9c']), 0.95 + r() * 0.15)
        }
      } else if (row === 1) { // carrots, tops showing
        g.add(mesh(new THREE.SphereGeometry(0.065, 10, 8), lambert({ color: '#d9905a' }), x, gy - 0.02, z))
        for (let k = 0; k < 12; k++) {
          const a = r() * 6.28, n = new THREE.Vector3(Math.cos(a), 0.4, Math.sin(a)).normalize()
          veg.stick(new THREE.Vector3(x + Math.cos(a) * 0.06, gy + 0.08 + r() * 0.2, z + Math.sin(a) * 0.06), n, (r() - 0.5) * 0.6, 0.85, '#8fa860', 0.9 + r() * 0.3)
        }
      } else if (i % 2 === 0) { // pumpkins
        const p = new THREE.Group()
        for (let k = 0; k < 8; k++) {
          const lobe = mesh(new THREE.SphereGeometry(0.15, 10, 8).scale(0.75, 1, 1), lambert({ color: '#d99a5e' }), Math.cos(k * 0.785) * 0.1, 0, Math.sin(k * 0.785) * 0.1)
          lobe.rotation.y = -k * 0.785
          p.add(lobe)
        }
        p.add(mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.12, 6), dark, 0, 0.17, 0))
        p.position.set(x, gy + 0.05, z)
        p.scale.setScalar(0.85 + r() * 0.5)
        g.add(p)
        for (let k = 0; k < 12; k++) veg.stick(new THREE.Vector3(x + (r() - 0.5) * 0.7, gy + 0.03 + r() * 0.1, z + (r() - 0.5) * 0.5), new THREE.Vector3((r() - 0.5) * 0.6, 1, (r() - 0.5) * 0.6).normalize(), r() * 6, 1.4, pick(r, LEAVES))
      }
    }
  }
  for (const [x, z, w, d] of [[bx, bz - 1.65, 3.7, 0.1], [bx, bz + 1.65, 3.7, 0.1], [bx - 1.85, bz, 0.1, 3.3], [bx + 1.85, bz, 0.1, 3.3]]) planks.add([x, y(x, z) + 0.1, z], [0, 0, 0], [w, 0.24, d], '#b98f62')
  solid(bx - 0.9, bz, 1.55)
  solid(bx + 0.9, bz, 1.55)

  // ── woodpile under the left wall
  const logs = new Bits(new THREE.CylinderGeometry(0.13, 0.13, 0.75, 9).rotateZ(Math.PI / 2), lambert({ color: '#937a62' })), ends = new Bits(new THREE.CircleGeometry(0.115, 10), lambert({ color: '#e3c597' }))
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9 - row; i++) {
    const z = -1.85 + i * 0.27 + row * 0.135, ly = 0.15 + row * 0.235, s = 0.9 + r() * 0.18, x = -3.85 + (r() - 0.5) * 0.1
    logs.add([x, ly, z], [r() * 6, 0, 0], [1, s, s])
    ends.add([x - 0.38, ly, z], [0, -Math.PI / 2, 0], s, pick(r, ['#ffffff', '#f3dfc4', '#ead2ae']))
  }
  solid(-4, -0.8, 0.9)
  // chopping block
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.45, 14), dark, -5.4, y(-5.4, 1.4) + 0.2, 1.4), mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 14), lambert({ color: '#e3c597' }), -5.4, y(-5.4, 1.4) + 0.435, 1.4))
  solid(-5.4, 1.4, 0.35)

  // ── bench, pots, barrel, watering can, basket
  for (const dy of [0, 1]) planks.add([-2.1, 0.44, 2.92 + dy * 0.2], [0, 0, 0], [1.6, 0.06, 0.18], '#9c7c58')
  for (const s of [-1, 1]) planks.add([-2.1 + s * 0.62, 0.22, 3.02], [0, 0, 0], [0.09, 0.42, 0.34], '#b0916c')
  solid(-2.1, 3.05, 0.55)
  const quilt = mesh(box(0.5, 0.09, 0.4, 0.04), lambert({ color: '#d9ae74' }), -2.5, 0.51, 3.02)
  g.add(quilt, mesh(box(0.34, 0.24, 0.12, 0.06), lambert({ color: '#8fa9b2' }), -2.5, 0.65, 2.9))
  const pot = (x: number, z: number, s: number, flowers: string) => {
    g.add(mesh(new THREE.CylinderGeometry(0.17 * s, 0.12 * s, 0.27 * s, 14), clay, x, y(x, z) + 0.13 * s, z), mesh(new THREE.TorusGeometry(0.17 * s, 0.025 * s, 6, 18).rotateX(Math.PI / 2), clay, x, y(x, z) + 0.26 * s, z))
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28, u = r(), n = new THREE.Vector3(Math.cos(a) * u, 1.1 - u, Math.sin(a) * u).normalize()
      const p = new THREE.Vector3(x, y(x, z) + 0.32 * s, z).addScaledVector(n, 0.2 * s)
      leaves.stick(p, n, r() * 6, 0.8, pick(r, LEAVES), 0.9 + r() * 0.3)
      if (i % 2 === 0) roses.stick(p.addScaledVector(n, 0.05), n, r() * 6, 0.8, flowers)
    }
  }
  pot(-0.75, 2.95, 1.1, '#fff1e4')
  pot(1.85, 3.0, 1.25, '#d6928f')
  pot(2.35, 2.9, 0.85, '#ecd08a')
  pot(3.35, 2.75, 1.05, '#b9aecf')
  const barrel = new THREE.Group()
  barrel.add(mesh(new THREE.LatheGeometry([[0, 0], [0.27, 0], [0.34, 0.42], [0.27, 0.86], [0.24, 0.86], [0.22, 0.78], [0, 0.78]].map(([a, b]) => new THREE.Vector2(a, b)), 18), wood))
  for (const [ry, rr] of [[0.14, 0.3], [0.42, 0.345], [0.72, 0.305]]) barrel.add(mesh(new THREE.TorusGeometry(rr, 0.018, 6, 22).rotateX(Math.PI / 2), iron, 0, ry, 0))
  barrel.position.set(-3.62, 0, 2.85)
  g.add(barrel)
  solid(-3.62, 2.85, 0.35)
  const can = new THREE.Group(), tin = lambert({ color: '#86a9a5' })
  can.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.24, 14), tin, 0, 0.12, 0), mesh(new THREE.TorusGeometry(0.12, 0.014, 6, 16), tin, 0, 0.26, 0))
  const spout = mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.34, 8), tin, 0.22, 0.18, 0)
  spout.rotation.z = -0.85
  can.add(spout)
  can.position.set(-2.75, y(-2.75, 4.3), 4.35)
  can.rotation.y = 0.8
  g.add(can)

  // ── washing line; the cloth moves in the wind
  const lineA = [4.6, 3.6], lineB = [7.1, 2.4], ly = 1.85
  for (const [x, z] of [lineA, lineB]) {
    planks.add([x, y(x, z) + 0.98, z], [0, 0.45, 0], [0.1, 2, 0.1], '#b0916c')
    planks.add([x, y(x, z) + 1.86, z], [0, 0.45 + Math.PI / 2, 0], [0.62, 0.07, 0.07], '#b0916c')
    solid(x, z, 0.15)
  }
  const across = Math.atan2(-(lineB[1] - lineA[1]), lineB[0] - lineA[0]), span = Math.hypot(lineB[0] - lineA[0], lineB[1] - lineA[1])
  const baseY = y(5.85, 3)
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, span, 5).rotateZ(Math.PI / 2).rotateY(across), dark, 5.85, baseY + ly, 3))
  ;([[0.17, 0.62, 0.95, '#d6cab4'], [0.44, 0.45, 0.6, '#cf9684'], [0.64, 0.38, 0.5, '#9fb4b8'], [0.86, 0.5, 0.8, '#e3cd96']] as [number, number, number, string][]).forEach(([t, w, h, color]) => {
    const m = misty(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), `float hang = .5-position.y/${h.toFixed(2)}; transformed.z += (sin(uTime*2.1+position.x*5.+modelMatrix[3].x*4.)*.06+sin(uTime*.9)*.08)*hang;`)
    const c = mesh(new THREE.PlaneGeometry(w, h, 8, 8), m, lineA[0] + (lineB[0] - lineA[0]) * t, baseY + ly - h / 2, lineA[1] + (lineB[1] - lineA[1]) * t)
    c.rotation.y = across
    g.add(c)
  })

  // ── lantern posts at the gate and a string of lights to the house
  const bulb = new THREE.SphereGeometry(0.05, 8, 6), cord = lambert({ color: '#5b4a3e' })
  const string = (a: THREE.Vector3, b: THREE.Vector3, drop: number) => {
    const mid = a.clone().lerp(b, 0.5)
    mid.y -= drop * 2
    const c = new THREE.QuadraticBezierCurve3(a, mid, b)
    g.add(mesh(new THREE.TubeGeometry(c, 20, 0.01, 4), cord))
    for (let i = 1; i < 11; i++) {
      const p = c.getPoint(i / 11)
      const b = mesh(bulb, lampGlass, p.x, p.y - 0.06, p.z)
      b.castShadow = false
      g.add(b)
    }
  }
  string(new THREE.Vector3(3.55, 2.5, 2.6), new THREE.Vector3(gr, archY + 2.3, F), 0.45)
  string(new THREE.Vector3(-3.5, 2.5, 2.6), new THREE.Vector3(gl, archY + 2.3, F), 0.6)
  for (const x of [gl - 0.45, gr + 0.45]) {
    const gy = y(x, F + 0.35)
    planks.add([x, gy + 0.62, F + 0.35], [0, 0, (r() - 0.5) * 0.08], [0.12, 1.3, 0.12], '#b0916c')
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8), lampGlass, x, gy + 1.4, F + 0.35), mesh(new THREE.ConeGeometry(0.18, 0.16, 8), iron, x, gy + 1.6, F + 0.35), mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 8), iron, x, gy + 1.27, F + 0.35))
  }
  const gateLight = new THREE.PointLight('#ffb765', 0, 9, 1.5)
  gateLight.position.set(GATE.x, archY + 1.6, F + 0.7)
  g.add(gateLight)

  // ── what the storm left behind
  for (const [x, z, a] of [[3.7, 4.4, 0.7], [4.3, 5, 1.4], [3.1, 5.3, -0.4]]) planks.add([x, y(x, z) + 0.07, z], [0.03, a, 0.05], [1.3, 0.07, 0.2], '#b0916c')
  for (let i = 0; i < 16; i++) planks.add([2.2 + r() * 2.2, y(3, 4) + 0.06, 3.5 + r() * 1.9], [r() * 0.5, r() * 6, r() * 0.4], [0.26, 0.05, 0.3], pick(r, ['#c4704f', '#b5614a', '#cf8259']))
  // stones and mushrooms gather along the walls and fence
  for (let i = 0; i < 46; i++) {
    const s = 0.12 + r() * 0.26, edge = i % 2
    const x = edge ? L + r() * (R - L) : -3.4 + r() * 6.8, z = edge ? F + (r() - 0.5) * 0.7 : 2.55 + r() * 0.2
    if (Math.abs(x - (edge ? GATE.x : 0.6)) < 1.3) continue
    rock(x, z, [s * 1.3, s * 0.8, s], s * 0.1)
  }
  const cap = lambert({ color: '#bf7560' }), stem = lambert({ color: '#fff0dc' })
  for (const [mx, mz] of [[-6.9, 7], [6.9, 0.4], [-3.7, 1.4], [6.7, 6.8]]) for (let i = 0; i < 5; i++) {
    const x = mx + (r() - 0.5) * 0.5, z = mz + (r() - 0.5) * 0.5, s = 0.6 + r() * 0.8, gy = y(x, z)
    g.add(mesh(new THREE.CylinderGeometry(0.025 * s, 0.035 * s, 0.13 * s, 7), stem, x, gy + 0.06 * s, z), mesh(new THREE.SphereGeometry(0.085 * s, 12, 6, 0, 6.3, 0, 1.6), cap, x, gy + 0.11 * s, z))
  }
  // a bird house on a pole
  planks.add([6.6, y(6.6, 6.3) + 0.95, 6.3], [0, 0, 0.03], [0.09, 2, 0.09], '#b0916c')
  g.add(mesh(box(0.3, 0.34, 0.3, 0.03, 1), lambert({ color: '#9fb4b8' }), 6.6, y(6.6, 6.3) + 2.05, 6.3), mesh(new THREE.ConeGeometry(0.32, 0.26, 4).rotateY(Math.PI / 4), lambert({ color: '#b07d66' }), 6.6, y(6.6, 6.3) + 2.34, 6.3), mesh(new THREE.CircleGeometry(0.06, 14), dark, 6.6, y(6.6, 6.3) + 2.06, 6.455))
  solid(6.6, 6.3, 0.15)

  g.add(planks.build(BLOCK), stones.build(new THREE.IcosahedronGeometry(0.5, 1)), leaves.build(), veg.build(), roses.build(false), logs.build(new THREE.CylinderGeometry(0.13, 0.13, 0.75, 6, 1, true).rotateZ(Math.PI / 2)), ends.build(false))
  g.position.set(COTTAGE.x, 0, COTTAGE.z)
  g.rotation.y = COTTAGE.turn
  return { group: g, solids, rails, update: (wake: number, night: number) => { gateLight.intensity = wake * night * 11 } }
}
