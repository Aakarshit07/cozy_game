import * as THREE from 'three'
import { skinned } from '../game/cloth'
import { box, mesh } from './bits'
import { lambert } from './mist'
import { COTTAGE, fromYard, height, rng } from './terrain'

export type Piece = { p: [number, number, number]; r: [number, number, number]; s: [number, number, number]; color: string; shade: number }
export type Mess = { broken: Piece[]; mended: Piece[] }

export const SECTION = 0.82
const BUTT = 0.23, TOP = 0.15
export const FALLEN = [
  { x: -5.1, z: 6.95, turn: 1.75, logs: 3, stump: false },
  { x: -1.6, z: 6.35, turn: 2.95, logs: 3, stump: false },
  { x: -8.9, z: 4.6, turn: 1.2, logs: 3, stump: true },
  { x: 9.3, z: 0.4, turn: 1.45, logs: 3, stump: true },
]
export type Fallen = (typeof FALLEN)[number]

export const sectionAt = (t: Fallen, i: number) => ({ x: t.x + Math.cos(t.turn) * SECTION * (i + 0.5), z: t.z - Math.sin(t.turn) * SECTION * (i + 0.5) })
const floor = (x: number, z: number) => { const w = fromYard(x, z); return height(w.x, w.z) }

const TURN = Math.PI * 2, SIDES = 28
const groove = (seed: number, a: number) => 1 + 0.035 * Math.sin(a * 7 + seed * 2.1) + 0.022 * Math.sin(a * 12 + seed)
function ridged(seed: number, low: number, high: number, long: number) {
  return skinned(18, 1, true, (u, t, v) => { const a = u * TURN, w = (t ? low : high) * groove(seed, a); v.set(Math.sin(a) * w, long * (0.5 - t), Math.cos(a) * w) })
}
export function torn(seed: number, wide: number, tall: number, flare: number, rough = 1) {
  const r = rng(500 + seed), tears = Array.from({ length: SIDES }, (_, i) => (i % 2 ? 0.25 + r() * 0.75 : r() * 0.22)), split = r() * TURN
  const rim = (k: number) => { const near = Math.pow(0.5 + 0.5 * Math.cos((k / SIDES) * TURN - split), 2.2); return tall + (near * 0.13 + tears[k % SIDES] * (0.035 + 0.1 * near)) * rough }
  const at = (u: number) => Math.round(u * SIDES) % SIDES
  const bark = skinned(SIDES, 4, true, (u, t, v) => {
    const k = at(u), a = u * TURN, y = rim(k) * (1 - t), foot = Math.pow(Math.max(0, 1 - y / tall), 2.4) * flare
    const w = wide * groove(seed, a) * (1 + foot * (0.55 + 0.45 * Math.sin(a * 5 + seed * 1.7)))
    v.set(Math.sin(a) * w, y, Math.cos(a) * w)
  })
  const floor = (a: number, w: number) => tall - 0.05 * rough + 0.05 * rough * (w / wide) * Math.cos(a - split)
  const wood = skinned(SIDES, 2, true, (u, t, v) => {
    const k = at(u), a = u * TURN, inner = 0.8 + 0.05 * Math.sin(k * 2.4), w = wide * groove(seed, a) * THREE.MathUtils.lerp(inner, 0.985, t)
    v.set(Math.sin(a) * w, THREE.MathUtils.lerp(floor(a, w), rim(k) - 0.004, t * t), Math.cos(a) * w)
  })
  const rings = [0.86, 0.56, 0.45].map((size, n) => {
    const disc = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2), p = disc.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), w = i ? wide * size * (1 + 0.04 * Math.sin(a * 3 + seed)) : 0; p.setXYZ(i, Math.sin(a) * w, floor(a, w) + n * 0.003, Math.cos(a) * w) }
    return disc
  })
  return { bark, wood, rings }
}

export function makeStorm(messes: Record<string, Mess>) {
  const root = new THREE.Group(), bark = ['#80664f', '#76604c', '#886d54'].map((color) => lambert({ color })), pale = lambert({ color: '#e0c08c' }), ring = lambert({ color: '#c39a66' })
  root.position.set(COTTAGE.x, 0, COTTAGE.z)
  root.rotation.y = COTTAGE.turn
  const plank = box(1, 1, 1, 0.14, 1)

  function trunk(on: THREE.Group, t: Fallen, k: number, left: number) {
    const r = rng(900 + k * 17), skin = bark[k % 3]
    for (let i = 0; i < t.logs; i++) {
      const wide = (n: number) => THREE.MathUtils.lerp(BUTT, TOP, n / t.logs), at = sectionAt(t, i), g = new THREE.Group(), turns = Array.from({ length: 4 }, () => r())
      if (i >= left) continue
      const ends = [-1, 1].map((s) => { const a = SECTION * 0.5 * s; return floor(at.x + Math.cos(t.turn) * a, at.z - Math.sin(t.turn) * a) })
      g.position.set(at.x, (ends[0] + ends[1]) / 2 + wide(i + 0.5) * 0.86, at.z)
      g.rotation.set(0, t.turn, Math.atan2(ends[1] - ends[0], SECTION), 'YXZ')
      const thin = wide(i + 1)
      g.add(mesh(ridged(k, wide(i), thin, SECTION * 1.02).rotateZ(-Math.PI / 2), skin))
      if (i === left - 1) for (const [rad, m, out] of [[thin * 1.03, skin, 0.505], [thin * 0.9, pale, 0.512], [thin * 0.5, ring, 0.516], [thin * 0.36, pale, 0.52]] as const) g.add(mesh(new THREE.CircleGeometry(rad, 16).rotateY(Math.PI / 2), m, SECTION * out, 0, 0))
      if (i > 0) branch(g, (turns[0] - 0.5) * SECTION * 0.5, thin, (turns[1] - 0.5) * 2.2, 0.1 + turns[2] * 0.16, skin)
      if (i === 0) {
        const end = torn(k + 40, wide(0), 0.12, 0)
        for (const [geometry, m] of [[end.bark, skin], [end.wood, pale], ...end.rings.map((q, n) => [q, n % 2 ? ring : pale] as const)] as const) g.add(mesh(geometry.rotateZ(Math.PI / 2), m, -SECTION / 2 + 0.05, 0, 0))
      }
      on.add(g)
    }
    if (t.stump) {
      const x = t.x - Math.cos(t.turn) * 0.75, z = t.z + Math.sin(t.turn) * 0.75, g = new THREE.Group(), base = torn(k, BUTT * 1.04, 0.42, 0.75)
      g.position.set(x, floor(x, z) - 0.05, z)
      g.rotation.y = t.turn
      g.add(mesh(base.bark, skin), mesh(base.wood, pale), ...base.rings.map((q, n) => mesh(q, n % 2 ? ring : pale)))
      on.add(g)
    }
  }
  function branch(g: THREE.Group, along: number, wide: number, lean: number, long: number, skin: THREE.Material) {
    const stub = new THREE.Group()
    stub.add(mesh(new THREE.CylinderGeometry(0.036, 0.058, long + 0.06, 8, 1, true).translate(0, long / 2 - 0.03, 0), skin), mesh(new THREE.CircleGeometry(0.036, 8).rotateX(-Math.PI / 2), pale, 0, long, 0))
    stub.rotation.set(lean, 0, -0.5, 'XYZ')
    stub.position.set(along, Math.cos(lean) * wide * 0.92, Math.sin(lean) * wide * 0.92)
    g.add(stub)
  }

  function draw(left: (trunk: number) => number, done: (job: string) => boolean) {
    const g = new THREE.Group()
    g.userData.changes = true
    FALLEN.forEach((t, k) => trunk(g, t, k, left(k)))
    for (const [job, mess] of Object.entries(messes)) for (const { p, r, s, color, shade } of done(job) ? mess.mended : mess.broken) {
      const m = mesh(plank.clone(), lambert({ color: new THREE.Color(color).multiplyScalar(shade) }), ...p)
      m.rotation.set(...r, 'YXZ')
      m.scale.set(...s)
      g.add(m)
    }
    return g
  }
  return { root, draw }
}
