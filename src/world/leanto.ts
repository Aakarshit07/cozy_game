import * as THREE from 'three'
import { box, mesh } from './bits'
import { lambert } from './mist'
import { torn } from './storm'
import { COTTAGE, fromYard } from './terrain'

export const LEANTO = { x: -3.4, z: -6.5, cuts: 3, posts: 2, boards: 3 }
export type LeanToState = { cut: number; posts: number; boards: number }

const BACK = { y: 1.55, z: -0.72 }, FRONT = { y: 2.08, z: 0.72 }, WIDE = 1.12, LONG = 1.95
const LAID = Math.atan2(FRONT.y - BACK.y, FRONT.z - BACK.z), SLUMPED = -0.86
const SHEETS = [{ x: -0.88, by: 1 }, { x: -0.44, by: 1 }, { x: 0, by: 2 }, { x: 0.44, by: 2 }, { x: 0.88, by: 3 }]
const TRUNK = { from: [-2.35, 0.2, 0.78], to: [1.35, 1.02, -0.06], thick: 0.16 }

export const place = (x: number, z: number) => fromYard(LEANTO.x + x, LEANTO.z + z)
export const cutAt = (left: number) => { const k = (left - 0.5) / LEANTO.cuts, { from, to } = TRUNK; return place(from[0] + (to[0] - from[0]) * k, from[2] + (to[2] - from[2]) * k) }

export function makeLeanTo() {
  const wood = ['#9a7a56', '#8d7050', '#a38660'].map((color) => lambert({ color })), roof = ['#a8835a', '#96754f', '#b08d64'].map((color) => lambert({ color })), dark = lambert({ color: '#6f543d' }), bark = lambert({ color: '#7a6350' }), leaves = lambert({ color: '#6f8a48' }), fresh = lambert({ color: '#8da356' }), pale = lambert({ color: '#e0c08c' }), iron = lambert({ color: '#7d8488' }), glass = lambert({ color: '#b9d3cf' }), red = lambert({ color: '#b5523f' }), blue = lambert({ color: '#5f7fa8' })
  const root = new THREE.Group()
  root.position.set(COTTAGE.x, 0, COTTAGE.z)
  root.rotation.y = COTTAGE.turn

  function between(g: THREE.BufferGeometry, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3) {
    const o = mesh(g, m, ...a.clone().add(b).multiplyScalar(0.5).toArray())
    o.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize())
    return o
  }
  function bench(g: THREE.Group) {
    const top = 0.76
    for (const [z, w] of [[-0.55, 0.24], [-0.31, 0.22]]) g.add(mesh(box(1.7, 0.06, w, 0.015, 1), wood[2], 0, top - 0.03, z))
    for (const x of [-0.75, 0.75]) for (const z of [-0.6, -0.27]) g.add(mesh(box(0.08, top - 0.06, 0.08, 0.012, 1), dark, x, (top - 0.06) / 2, z))
    g.add(mesh(box(1.5, 0.04, 0.34, 0.01, 1), wood[1], 0, 0.24, -0.44))
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.12, 8).rotateX(Math.PI / 2), i % 2 ? blue : red, -0.72 + i * 0.09, top + 0.018, -0.36), mesh(box(0.016, 0.008, 0.11, 0.002, 1), iron, -0.72 + i * 0.09, top + 0.014, -0.475))
    g.add(mesh(box(0.3, 0.05, 0.05, 0.01, 1), dark, -0.12, top + 0.025, -0.58))
    g.add(mesh(new THREE.LatheGeometry([[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.1], [0.05, 0.12], [0.052, 0.13]].map(([a, b]) => new THREE.Vector2(a, b)), 14), glass, 0.42, top, -0.5))
    const handle = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.26, 7), wood[0], 0.44, top + 0.15, -0.5), head = mesh(box(0.13, 0.045, 0.045, 0.008, 1), iron, 0.475, top + 0.285, -0.5)
    handle.rotation.z = -0.22
    head.rotation.z = -0.22
    g.add(handle, head)
    for (const [x, z, a] of [[0.6, -0.33, 0.4], [0.68, -0.42, 1.9], [0.55, -0.26, 2.6], [0.74, -0.3, 1.1]]) {
      const nail = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 5).rotateZ(Math.PI / 2), iron, x, top + 0.006, z)
      nail.rotation.y = a
      g.add(nail)
    }
    g.add(mesh(new THREE.TorusGeometry(0.05, 0.014, 6, 16).rotateX(Math.PI / 2), pale, 0.26, top + 0.014, -0.33))
  }
  function trunk(g: THREE.Group, left: number) {
    const from = new THREE.Vector3(...TRUNK.from), to = new THREE.Vector3(...TRUNK.to), at = (k: number) => from.clone().lerp(to, k / LEANTO.cuts), long = from.distanceTo(to) / LEANTO.cuts
    for (let i = 0; i < left; i++) {
      const a = TRUNK.thick * (1.15 - i * 0.14), b = TRUNK.thick * (1.15 - (i + 1) * 0.14)
      g.add(between(new THREE.CylinderGeometry(a, b, long * 1.01, 14, 1, true).rotateZ(Math.PI / 2), bark, at(i), at(i + 1)))
      if (i === left - 1) for (const [r, m, out] of [[b, bark, 0.502], [b * 0.9, pale, 0.506]] as const) {
        const cap = between(new THREE.CircleGeometry(r, 14).rotateY(Math.PI / 2).translate(long * out, 0, 0), m, at(i), at(i + 1))
        g.add(cap)
      }
      if (i === 0) {
        const end = torn(77, a, 0.12, 0), turn = between(new THREE.BufferGeometry(), bark, at(0), at(1)).quaternion
        for (const [geometry, m] of [[end.bark, bark], [end.wood, pale]] as const) { const o = mesh(geometry.rotateZ(Math.PI / 2), m, ...from.toArray()); o.quaternion.copy(turn); g.add(o) }
      }
    }
    for (const [k, turn, up, long] of [[0.7, 0.5, 0.7, 0.75], [1.15, -2.1, 0.5, 0.6], [1.7, 0.9, 1, 0.7], [2.2, -1.2, 0.8, 0.55], [2.55, 2.3, 1.1, 0.5]]) {
      if (k > left) continue
      const a = at(k), tip = a.clone().add(new THREE.Vector3(Math.sin(turn) * long * 0.8, up * long * 0.7, Math.cos(turn) * long * 0.8))
      g.add(between(new THREE.CylinderGeometry(0.045, 0.02, a.distanceTo(tip), 7).rotateZ(Math.PI / 2), bark, a, tip))
      if (k > 1.4) for (let i = 0; i < 7; i++) {
        const q = i * 2.4, leaf = mesh(new THREE.IcosahedronGeometry(0.15, 1).scale(1, 0.55, 0.8), i % 2 ? leaves : fresh, tip.x + Math.cos(q) * 0.17, tip.y + (i % 3 - 1) * 0.09, tip.z + Math.sin(q) * 0.17)
        leaf.rotation.set(i, q, 0)
        g.add(leaf)
      }
    }
    if (left) return
    for (const [x, y, z] of [[1.75, 0.13, -0.5], [1.75, 0.13, -0.22], [1.75, 0.36, -0.36]]) {
      const log = mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.8, 12), bark, x, y, z)
      log.rotation.set(0, Math.PI / 2, Math.PI / 2, 'YXZ')
      g.add(log)
    }
  }
  function draw({ cut, posts, boards }: LeanToState) {
    const g = new THREE.Group()
    g.userData.changes = true
    g.position.set(LEANTO.x, 0, LEANTO.z)
    bench(g)
    for (const s of [-1, 1]) g.add(mesh(box(0.11, BACK.y, 0.11, 0.02, 1), wood[0], s * WIDE, BACK.y / 2, BACK.z))
    g.add(mesh(box(WIDE * 2 + 0.3, 0.09, 0.09, 0.02, 1), dark, 0, BACK.y + 0.02, BACK.z))
    for (let i = 0; i < LEANTO.posts; i++) {
      const s = i ? 1 : -1, up = i < posts, post = mesh(box(0.12, FRONT.y, 0.12, 0.02, 1), wood[1], up ? s * WIDE : s * 0.9, up ? FRONT.y / 2 : 0.06, up ? FRONT.z : 1.5 + i * 0.26)
      if (!up) post.rotation.set(0, s * 0.12, Math.PI / 2, 'YXZ')
      g.add(post)
    }
    const beam = mesh(box(WIDE * 2 + 0.3, 0.09, 0.09, 0.02, 1), dark, 0, posts === LEANTO.posts ? FRONT.y + 0.02 : 0.045, posts === LEANTO.posts ? FRONT.z : 2.05)
    g.add(beam)
    SHEETS.forEach(({ x, by }, i) => {
      const laid = boards >= by, tilt = laid ? LAID : SLUMPED + (i % 2) * 0.03, o = mesh(box(0.41, 0.045, LONG, 0.012, 1), roof[i % 3])
      const along = laid ? 0.72 : LONG / 2 - 0.12
      o.position.set(x, BACK.y + 0.09 + Math.sin(tilt) * along, BACK.z + Math.cos(tilt) * along)
      o.rotation.set(-tilt, laid ? 0 : (i % 3 - 1) * 0.03, 0)
      g.add(o)
    })
    trunk(g, LEANTO.cuts - cut)
    return g
  }
  return { root, draw }
}
