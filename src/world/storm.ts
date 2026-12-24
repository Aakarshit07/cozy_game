import * as THREE from 'three'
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

export function makeStorm(messes: Record<string, Mess>) {
  const root = new THREE.Group(), bark = ['#8b6d52', '#7d6049', '#947658'].map((color) => lambert({ color })), pale = lambert({ color: '#ecd2a2' }), ring = lambert({ color: '#cfa873' })
  root.position.set(COTTAGE.x, 0, COTTAGE.z)
  root.rotation.y = COTTAGE.turn
  const plank = box(1, 1, 1, 0.14, 1)

  function trunk(on: THREE.Group, t: Fallen, k: number, left: number) {
    const r = rng(900 + k * 17)
    for (let i = 0; i < t.logs; i++) {
      const wide = (n: number) => THREE.MathUtils.lerp(BUTT, TOP, n / t.logs), at = sectionAt(t, i), g = new THREE.Group(), stubs = 1 + (i > 0 ? 1 : 0), turns = Array.from({ length: stubs * 3 }, () => r())
      if (i >= left) continue
      const ends = [-1, 1].map((s) => { const a = SECTION * 0.5 * s; return floor(at.x + Math.cos(t.turn) * a, at.z - Math.sin(t.turn) * a) })
      g.position.set(at.x, (ends[0] + ends[1]) / 2 + wide(i + 0.5) * 0.86, at.z)
      g.rotation.set(0, t.turn, Math.atan2(ends[1] - ends[0], SECTION), 'YXZ')
      const thick = wide(i), thin = wide(i + 1)
      g.add(mesh(new THREE.CylinderGeometry(thin, thick, SECTION * 1.02, 11, 1, true).rotateZ(-Math.PI / 2), bark[(i + k) % 3]))
      if (i === left - 1) for (const [rad, m, out] of [[thin, bark[1], 0.505], [thin * 0.86, pale, 0.512], [thin * 0.42, ring, 0.518]] as const) g.add(mesh(new THREE.CircleGeometry(rad, 12).rotateY(Math.PI / 2), m, SECTION * out, 0, 0))
      for (let b = 0; b < stubs; b++) {
        const long = 0.24 + turns[b * 3] * 0.3, stub = mesh(new THREE.CylinderGeometry(0.018, 0.05, long, 6).translate(0, long / 2 + thin * 0.8, 0), bark[(b + k) % 3], (turns[b * 3 + 1] - 0.5) * SECTION * 0.6, 0, 0)
        stub.rotation.set((turns[b * 3 + 2] - 0.5) * 2.4, 0, -0.45)
        g.add(stub)
      }
      if (i === 0) splinters(g, -SECTION / 2, thick, r, Math.PI / 2)
      on.add(g)
    }
    if (t.stump) {
      const x = t.x - Math.cos(t.turn) * 0.75, z = t.z + Math.sin(t.turn) * 0.75, g = new THREE.Group()
      g.position.set(x, floor(x, z), z)
      g.add(mesh(new THREE.CylinderGeometry(BUTT * 1.02, BUTT * 1.45, 0.5, 11, 1, true).translate(0, 0.17, 0), bark[k % 3]))
      splinters(g, 0.42, BUTT, rng(700 + k), 0)
      on.add(g)
    }
  }
  function splinters(g: THREE.Group, along: number, wide: number, r: () => number, lean: number) {
    const crown = new THREE.Group()
    crown.add(mesh(new THREE.CircleGeometry(wide * 0.97, 11).rotateX(-Math.PI / 2), ring))
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + r() * 0.4, out = wide * (0.45 + 0.45 * (i % 2)), long = 0.1 + r() * 0.2
      const s = mesh(new THREE.ConeGeometry(wide * 0.24, long, 4).translate(0, long / 2 - 0.01, 0), i % 3 ? pale : ring, Math.cos(a) * out, 0, Math.sin(a) * out)
      s.rotation.set(Math.sin(a) * 0.2, a, -Math.cos(a) * 0.2)
      crown.add(s)
    }
    crown.rotation.z = lean
    if (lean) crown.position.x = along
    else crown.position.y = along
    g.add(crown)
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
