import * as THREE from 'three'
import { lambert, misty, plain, softLeaf } from './mist'
import { COTTAGE, fromYard, height, rng } from './terrain'

/** Measured from the cottage, like everything in the yard. */
const BED = { x: -4.9, z: 5.2, rows: [-1.05, -0.03, 0.99], step: 0.72, across: 4 }
export const PLOTS = BED.rows.flatMap((dz) => Array.from({ length: BED.across }, (_, i) => ({ x: BED.x + (i - (BED.across - 1) / 2) * BED.step, z: BED.z + dz })))
const TOP = 0.17 // height of the ridges

type Vec = [number, number, number]
const mixed = new THREE.Color()

/** Gathers leaves, stalks and fruit into one painted shape. */
class Sculpt {
  private pos: number[] = []
  private nor: number[] = []
  private col: number[] = []
  /** Moves and turns whatever is added next. */
  at = new THREE.Matrix4()
  r: () => number
  constructor(seed: number) { this.r = rng(seed) }

  private vertex(p: THREE.Vector3, n: THREE.Vector3, c: THREE.Color) {
    const q = p.clone().applyMatrix4(this.at), m = n.clone().transformDirection(this.at)
    this.pos.push(q.x, q.y, q.z)
    this.nor.push(m.x, m.y, m.z)
    this.col.push(c.r, c.g, c.b)
  }
  /**
   * One leaf or petal, curving along its length. `lift` is its angle at the base (0 lies flat, 1.57 stands up),
   * `bend` how far that falls over the length, `cup` raises the edges, `full` moves the widest part towards the tip.
   */
  leaf(o: { from?: Vec; yaw: number; lift: number; bend?: number; len: number; wide: number; stalk?: number; cup?: number; full?: number; wave?: number; color: string; tip?: string; stem?: string; seg?: number; rib?: number }) {
    const { yaw, lift, bend = 0.6, len, wide, stalk = 0, cup = 0.25, full = 1, wave = 0, seg = 6, rib = 1.2 } = o
    const d = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw))
    const c = new THREE.Vector3(...(o.from ?? [0, 0, 0])), base = new THREE.Color(o.color), tip = new THREE.Color(o.tip ?? o.color)
    const shade = 0.92 + this.r() * 0.16, phase = this.r() * 6
    const ways = seg < 4 ? [-1, 0, 1] : [-1, -0.55, 0, 0.55, 1], rows: { p: THREE.Vector3; n: THREE.Vector3; c: THREE.Color }[][] = []
    if (stalk) {
      const a = c.clone()
      c.addScaledVector(d, Math.cos(lift + 0.1) * stalk)
      c.y += Math.sin(lift + 0.1) * stalk
      this.stem([a, c], 0.011, o.stem ?? o.color)
    }
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, a = lift - bend * t, n = new THREE.Vector3(0, Math.cos(a), 0).addScaledVector(d, -Math.sin(a))
      const w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.985, 0.04 + 0.95 * Math.pow(t, full))), 0.75)
      rows.push(ways.map((u) => {
        const p = c.clone().addScaledVector(side, u * w).addScaledVector(n, cup * u * u * w + wave * Math.abs(u) * Math.sin(t * 13 + phase + (u > 0 ? 2 : 0)))
        const lit = (u === 0 ? rib : 1 - Math.abs(u) * 0.05) * shade * (0.8 + 0.2 * Math.min(1, t * 2.5))
        return { p, n: n.clone().multiplyScalar(bend < -2 ? -1 : 1).addScaledVector(side, (bend < -2 ? 1 : -1) * u * cup * 1.3).add(new THREE.Vector3(0, 0.45, 0)).normalize(), c: mixed.copy(base).lerp(tip, t).multiplyScalar(lit).clone() }
      }))
      c.addScaledVector(d, Math.cos(a) * len / seg)
      c.y += Math.sin(a) * len / seg
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < ways.length - 1; j++) {
      const [a, b, e, f] = [rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j + 1]]
      for (const v of [a, b, e, b, f, e]) this.vertex(v.p, v.n, v.c)
    }
  }
  stem(points: (THREE.Vector3 | Vec)[], radius: number, color: string, end = radius * 0.8) {
    const p = points.map((q) => (Array.isArray(q) ? new THREE.Vector3(...q) : q))
    const curve = p.length > 2 ? new THREE.CatmullRomCurve3(p) : new THREE.LineCurve3(p[0], p[1])
    const n = p.length > 2 ? p.length * 3 : 1
    this.solid(new THREE.TubeGeometry(curve, n, 1, 6), (q, i, m) => {
      const t = Math.floor(i / 7) / n, c = curve.getPoint(t)
      q.sub(c).multiplyScalar(radius + (end - radius) * t).add(c)
      return m.set(color)
    })
  }
  /** Adds a ready-made shape. `paint` colours each point, and may move it. */
  solid(g: THREE.BufferGeometry, paint: (p: THREE.Vector3, i: number, c: THREE.Color) => THREE.Color, smooth = false) {
    const p = g.attributes.position, c: THREE.Color[] = [], v = new THREE.Vector3(), n = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      c.push(paint(v.fromBufferAttribute(p, i), i, new THREE.Color()).clone())
      p.setXYZ(i, v.x, v.y, v.z)
    }
    if (smooth) g.computeVertexNormals()
    const idx = g.index ? Array.from(g.index.array) : c.map((_, i) => i)
    for (const i of idx) this.vertex(v.fromBufferAttribute(p, i), n.fromBufferAttribute(g.attributes.normal, i), c[i])
  }
  /** A round fruit, darker underneath, with a soft shine towards the top. */
  ball(at: Vec, r: Vec, color: string, top = color, seg = 14) {
    this.solid(new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).scale(...r), (p, _, c) => {
      const k = p.y / r[1] * 0.5 + 0.5
      p.add(new THREE.Vector3(...at))
      return c.set(color).lerp(mixed.set(top), Math.min(1, k * k * 1.7)).multiplyScalar(0.72 + 0.34 * k)
    })
  }
  place(p: Vec = [0, 0, 0], r: Vec = [0, 0, 0], s = 1) { this.at.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), new THREE.Vector3(s, s, s)) }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    return g
  }
}

// ── the plants ──────────────────────────────────────────────────
const GOLDEN = 2.39996
/** Freshly planted: a little nest of earth with its seeds, and a tag in the colour of what will grow. */
function sown(s: Sculpt, seed: string, tag: string) {
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + s.r() * 0.3; s.ball([Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12], [0.034 + s.r() * 0.02, 0.026, 0.036], '#7a5d48', '#94745a', 7) }
  for (const [x, z] of [[-0.03, 0.03], [0.045, 0.01], [-0.005, -0.045]]) s.ball([x, 0.015, z], [0.024, 0.017, 0.018], seed, seed, 8)
  s.solid(new THREE.BoxGeometry(0.026, 0.26, 0.018).translate(0.2, 0.1, -0.1), (_p, _i, c) => c.set('#a98560'))
  s.solid(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 16).rotateX(Math.PI / 2).translate(0.2, 0.25, -0.092), (_p, _i, c) => c.set('#dcc096'))
  s.solid(new THREE.SphereGeometry(0.043, 12, 8).scale(1, 1, 0.4).translate(0.2, 0.25, -0.08), (_p, _i, c) => c.set(tag))
}
/** The first two leaves. */
function sprout(s: Sculpt, color: string, len: number, wide: number, lift = 0.75) {
  s.stem([[0, -0.02, 0], [0.01, 0.05, 0], [0, 0.1, 0]], 0.011, '#b9cf86')
  for (const a of [0.4, 0.4 + Math.PI]) s.leaf({ from: [0, 0.095, 0], yaw: a, lift, len, wide, color, cup: 0.35, seg: 5 })
  s.leaf({ from: [0, 0.1, 0], yaw: 1.9, lift: 1.3, len: len * 0.6, wide: wide * 0.5, color, seg: 4 })
}

function radish(s: Sculpt, stage: number) {
  if (stage === 1) return sprout(s, '#8fbf5e', 0.12, 0.05)
  const n = [0, 0, 5, 7, 9][stage], k = [0, 0, 0.62, 0.9, 1][stage], up = stage === 4 ? 0.13 : stage === 3 ? 0.045 : 0
  if (stage > 2) s.ball([0, up - 0.02, 0], stage === 4 ? [0.135, 0.125, 0.135] : [0.075, 0.07, 0.075], stage === 4 ? '#f3d9d8' : '#dd5a78', '#dc3f66', 18)
  for (let i = 0; i < n; i++) s.leaf({ from: [0, up + (stage > 2 ? 0.05 : 0), 0], yaw: i * GOLDEN, lift: 1.4 - i * 0.075, bend: 0.75, len: 0.27 * k * (0.9 + s.r() * 0.25), wide: 0.085 * k, stalk: 0.1 * k, stem: '#e08a9c', full: 1.5, wave: 0.012, color: '#6c9f45', tip: '#93bd57' })
}
function carrot(s: Sculpt, stage: number) {
  if (stage === 1) { for (let i = 0; i < 4; i++) s.leaf({ yaw: i * 1.6, lift: 1.35, bend: 0.5, len: 0.17 + s.r() * 0.05, wide: 0.012, color: '#9cc46a', seg: 5 }); return }
  const n = [0, 0, 5, 8, 11][stage], k = [0, 0, 0.6, 0.85, 1][stage], top = stage === 4 ? 0.09 : stage === 3 ? 0.03 : 0
  if (stage > 2) {
    const w = stage === 4 ? 1 : 0.6
    s.solid(new THREE.LatheGeometry([[0, 0.02], [0.03, 0.025], [0.075, 0], [0.09, -0.05], [0.075, -0.2]].map(([a, b]) => new THREE.Vector2(a * w, b * w)).reverse(), 14).translate(0, top, 0), (p, _, c) => c.set(Math.sin(p.y * 190) > 0.75 ? '#d9772f' : '#ee8f3f'))
  }
  for (let i = 0; i < n; i++) { // feathery fronds: small leaflets in pairs along an arching stalk
    const yaw = i * GOLDEN, lift = 1.45 - i * (0.75 / n), len = 0.46 * k * (0.85 + s.r() * 0.3), pts: THREE.Vector3[] = [new THREE.Vector3(0, top, 0)]
    for (let j = 1; j <= 8; j++) { const a = lift - 0.95 * (j / 8) ** 1.6, q = pts[j - 1].clone(); q.x += Math.sin(yaw) * Math.cos(a) * len / 8; q.z += Math.cos(yaw) * Math.cos(a) * len / 8; q.y += Math.sin(a) * len / 8; pts.push(q) }
    s.stem(pts.filter((_, j) => j % 2 === 0), 0.009, '#a3bf62', 0.003)
    for (let j = 3; j <= 8; j++) for (const side of [-1, 1]) {
      const size = 0.105 * k * Math.sin(Math.PI * (0.22 + (j / 8) * 0.62)), p = pts[j]
      s.leaf({ from: [p.x, p.y, p.z], yaw: yaw + side * 1, lift: 0.45, bend: 0.5, len: size, wide: size * 0.24, color: '#6fa548', tip: '#a5cb62', seg: 3, cup: 0.1 })
      s.leaf({ from: [p.x, p.y, p.z], yaw: yaw + side * 0.45, lift: 0.8, bend: 0.5, len: size * 0.75, wide: size * 0.2, color: '#7db04f', tip: '#b2d36c', seg: 3, cup: 0.1 })
    }
  }
}
function cabbage(s: Sculpt, stage: number) {
  if (stage === 1) return sprout(s, '#9fc0a0', 0.11, 0.06, 0.55)
  const n = [0, 0, 6, 9, 10][stage], k = [0, 0, 0.6, 0.88, 1.08][stage]
  for (let i = 0; i < n; i++) s.leaf({ from: [0, 0.02 + i * 0.004, 0], yaw: i * GOLDEN, lift: 0.35 + (i / n) * 0.75, bend: stage === 2 ? 0.5 : 0.15, len: (0.33 - i * 0.008) * k, wide: 0.155 * k, full: 1.35, cup: 0.5, wave: 0.02 * k, color: '#5c8656', tip: '#7ba065', rib: 1.4, seg: 7 })
  if (stage < 3) return
  const w = stage === 4 ? 1 : 0.55 // the heart: leaves that wrap over one another
  s.ball([0, 0.15 * w + 0.02, 0], [0.175 * w, 0.165 * w, 0.175 * w], '#77985a', '#93ae6d', 16)
  for (let i = 0; i < 8; i++) s.leaf({ from: [Math.sin(i * GOLDEN) * 0.05 * w, 0.015, Math.cos(i * GOLDEN) * 0.05 * w], yaw: i * GOLDEN, lift: 0.1 + (i % 2) * 0.08, bend: -3.1, len: 0.56 * w, wide: 0.17 * w, full: 1.05, cup: 0.3, wave: 0.01 * w, color: '#648d50', tip: '#93ae6d', rib: 1.34, seg: 9 })
}
function strawberry(s: Sculpt, stage: number) {
  const n = [0, 3, 6, 10, 12][stage], k = [0, 0.55, 0.8, 1, 1][stage]
  for (let i = 0; i < n; i++) { // three round leaflets to a stalk
    const yaw = i * GOLDEN, reach = (0.07 + 0.15 * Math.sqrt(i / 12)) * k, y = (0.2 - 0.12 * (i / 12)) * k, tip: Vec = [Math.sin(yaw) * reach, y, Math.cos(yaw) * reach]
    s.stem([[0, 0, 0], [tip[0] * 0.5, y * 0.8, tip[2] * 0.5], tip], 0.008, '#a9b96a')
    for (const t of [-1.15, 0, 1.15]) s.leaf({ from: tip, yaw: yaw + t, lift: 0.4, bend: 0.8, len: 0.13 * k, wide: 0.058 * k, full: 1.2, cup: 0.3, color: '#4f8a48', tip: '#7db15a', seg: 5 })
  }
  if (stage < 3) return
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3, d = 0.27 + (i % 2) * 0.05
    if (stage === 3 || i === 5) {
      s.place([Math.sin(a) * d * 0.7, 0.23 + (i % 2) * 0.03, Math.cos(a) * d * 0.7], [0.5, a, 0])
      s.stem([[0, 0, 0], [0, -0.09, -0.02], [0, -0.17, -0.07]], 0.006, '#a9b96a')
      for (let p = 0; p < 5; p++) s.leaf({ yaw: p * 1.257, lift: 0.25, bend: 0.3, len: 0.055, wide: 0.027, full: 1.3, color: '#fff6e8', rib: 1, seg: 4 })
      s.ball([0, 0.012, 0], [0.019, 0.013, 0.019], '#eec04a', '#f7d667', 8)
    } else {
      s.place([Math.sin(a) * d, 0.055, Math.cos(a) * d], [0.35, a, 0])
      s.solid(new THREE.SphereGeometry(0.062, 14, 12), (p, i2, c) => { const down = Math.max(0, -p.y / 0.062); p.x *= 1 - down * 0.5; p.z *= 1 - down * 0.5; p.y *= 1.25; return c.set((i2 * 7) % 11 === 0 && p.y < 0.05 ? '#f0b45e' : '#d8343c').multiplyScalar(0.8 + 0.3 * (p.y / 0.08 + 0.5)) })
      for (let p = 0; p < 5; p++) s.leaf({ from: [0, 0.068, 0], yaw: p * 1.257, lift: 0.1, bend: 0.8, len: 0.05, wide: 0.015, color: '#6fa24a', seg: 3 })
    }
    s.place()
  }
}
function sunflower(s: Sculpt, stage: number) {
  if (stage === 1) return sprout(s, '#7fb552', 0.15, 0.06, 0.5)
  const tall = [0, 0, 0.42, 0.86, 1.12][stage], n = [0, 0, 5, 8, 9][stage]
  s.stem([[0, -0.03, 0], [0.02, tall * 0.35, -0.01], [-0.015, tall * 0.7, 0], [0, tall, 0.02]], 0.026, '#8aa953', 0.018)
  for (let i = 0; i < n; i++) { const t = 0.14 + (i / n) * 0.74; s.leaf({ from: [0, tall * t, 0], yaw: i * 2.2 + 0.7, lift: 0.75, bend: 1.25, len: (stage === 2 ? 0.2 : 0.27) * (1.1 - t * 0.5), wide: 0.1 * (1.15 - t * 0.55), stalk: 0.06, full: 0.75, wave: 0.008, color: '#5f9444', tip: '#8dba57' }) }
  if (stage === 2) { for (let i = 0; i < 4; i++) s.leaf({ from: [0, tall - 0.02, 0.02], yaw: i * 1.6, lift: 1.1, bend: -0.3, len: 0.1, wide: 0.035, color: '#8fbf5e', seg: 4 }); return }
  s.place([0, tall + 0.02, 0.05], [stage === 3 ? 0.55 : 1.12, 0, 0])
  if (stage === 3) { // a fat green bud, just showing yellow
    s.ball([0, 0.02, 0], [0.075, 0.06, 0.075], '#7fa94c', '#e9bb3e', 12)
    for (let i = 0; i < 14; i++) s.leaf({ from: [0, -0.02, 0], yaw: i * 0.9, lift: 0.25, bend: -1.25, len: 0.15, wide: 0.034, color: '#6d9f47', tip: '#a3c863', seg: 5 })
  } else {
    for (let i = 0; i < 12; i++) s.leaf({ from: [0, -0.035, 0], yaw: i * 0.524 + 0.2, lift: 0.1, bend: 0.2, len: 0.2, wide: 0.04, color: '#6d9f47', seg: 4 })
    for (const [ring, m, l, up] of [[0, 17, 0.27, 0.1], [1, 15, 0.235, 0.38]]) for (let i = 0; i < m; i++) s.leaf({ from: [0, 0.005 * ring, 0], yaw: ((i + ring * 0.5) / m) * 6.283, lift: up + s.r() * 0.12, bend: 0.25, len: l * (0.93 + s.r() * 0.14), wide: 0.042, full: 1.1, color: '#e59a27', tip: '#ffd34f', rib: 1.04 })
    s.solid(new THREE.SphereGeometry(0.128, 22, 12, 0, 6.3, 0, 1.6).scale(1, 0.38, 1).translate(0, 0.022, 0), (p, i, c) => { const d = Math.hypot(p.x, p.z) / 0.128; return c.set(d > 0.82 ? '#b5722c' : d > 0.42 ? '#6b4327' : '#8a6a35').multiplyScalar(0.9 + (i % 3) * 0.12) })
  }
  s.place()
}
function pumpkin(s: Sculpt, stage: number) {
  if (stage === 1) return sprout(s, '#86b85a', 0.15, 0.085, 0.45)
  const n = [0, 0, 5, 8, 9][stage], k = [0, 0, 0.7, 0.95, 1][stage]
  for (let i = 0; i < n; i++) { // broad leaves held up like little umbrellas
    const yaw = i * GOLDEN + 0.9, d = (stage === 4 ? 0.2 : 0.08) + 0.09 * Math.sqrt(i) * k, y = (0.2 - 0.09 * (i / n)) * k, from: Vec = [Math.sin(yaw) * d, y, Math.cos(yaw) * d]
    s.stem([[0, 0, 0], [from[0] * 0.6, y * 0.95, from[2] * 0.6], from], 0.012, '#9fbb66')
    for (const [t, l] of [[-1.9, 0.75], [-0.95, 0.95], [0, 1.1], [0.95, 0.95], [1.9, 0.75]]) s.leaf({ from, yaw: yaw + t, lift: 0.12, bend: 0.65, len: 0.155 * k * l, wide: 0.072 * k, full: 0.95, cup: 0.12, color: '#5f9148', tip: '#89b25a', seg: 5 })
  }
  if (stage === 3) for (const [a, d] of [[0.6, 0.2], [3.2, 0.17]]) { // trumpet flowers, and the first small green fruit
    s.place([Math.sin(a) * d, 0.2, Math.cos(a) * d], [0.35, a, 0], 1.15)
    for (let i = 0; i < 6; i++) s.leaf({ yaw: i * 1.047, lift: 1.35, bend: 1.2, len: 0.12, wide: 0.036, full: 1.2, color: '#ee9f2e', tip: '#ffc94d', seg: 5 })
    s.place()
  }
  if (stage < 3) return
  const w = stage === 4 ? 1 : 0.42, off: Vec = stage === 4 ? [0, 0.17, 0] : [0.05, 0.07, 0.24]
  s.solid(new THREE.SphereGeometry(0.24 * w, 48, 18), (p, _, c) => {
    const a = Math.atan2(p.z, p.x), groove = Math.pow(Math.abs(Math.sin(a * 5)), 0.55), pole = Math.abs(p.y) / (0.24 * w), out = 0.86 + 0.16 * groove
    p.x *= out; p.z *= out
    p.y *= 0.76 - Math.max(0, pole - 0.72) * 0.55
    c.set(stage === 4 ? '#c9652a' : '#5f8a45').lerp(mixed.set(stage === 4 ? '#f09a45' : '#a9c46a'), groove * 0.95).multiplyScalar(0.86 + (p.y / (0.2 * w)) * 0.16)
    p.add(new THREE.Vector3(...off))
    return c
  }, true)
  const t = off[1] + 0.13 * w
  s.stem([[off[0], t, off[2]], [off[0] + 0.01, t + 0.07 * w, off[2]], [off[0] + 0.05 * w, t + 0.12 * w, off[2] + 0.02 * w]], 0.034 * w, '#8a9a55', 0.022 * w)
  if (stage === 4) s.stem(Array.from({ length: 9 }, (_, i): Vec => [0.05 + i * 0.016 + Math.cos(i * 1.5) * 0.022, 0.34 + Math.sin(i * 1.5) * 0.024, 0.05 + i * 0.012]), 0.006, '#9fbb66')
}

type Model = { seed: string; tag: string; grow: (s: Sculpt, stage: number) => void; /** Always faces the gate, instead of any way it likes. */ faces?: boolean }
/** One entry per crop. Each is drawn in five stages: sown, sprout, young, nearly there, ripe. */
export const LOOKS = {
  radish: { seed: '#d9b48a', tag: '#dc3f66', grow: radish },
  carrot: { seed: '#c9a873', tag: '#ee8f3f', grow: carrot },
  strawberry: { seed: '#ecc98a', tag: '#d8343c', grow: strawberry },
  cabbage: { seed: '#8d6b58', tag: '#9cc47f', grow: cabbage },
  sunflower: { seed: '#4d4640', tag: '#ffcf4a', grow: sunflower, faces: true },
  pumpkin: { seed: '#f2e6c8', tag: '#c9652a', grow: pumpkin },
} satisfies Record<string, Model>
export type CropId = keyof typeof LOOKS
export const STAGES = 5

/** What to draw in a plot. */
export type Shown = { crop: string; stage: number; progress: number } | null

/** The floor of the bed: trodden earth between the ridges, with old straw scattered over it. */
function makeFurrows(ground: (x: number, z: number) => number) {
  const r = rng(91), at: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), nx = 12, nz = 10
  const put = (x: number, y: number, z: number) => { at.push(x, ground(x, z) + y, z); col.push(c.r, c.g, c.b) }
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    c.set('#7b6249').multiplyScalar(0.86 + r() * 0.26)
    put(BED.x + (i / nx - 0.5) * 3.66, 0.035 + r() * 0.02, BED.z + (j / nz - 0.5) * 3.26)
    if (i < nx && j < nz) { const k = i * (nz + 1) + j; idx.push(k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1) }
  }
  for (let i = 0; i < 260; i++) {
    const row = Math.floor(r() * 4), z = BED.z + [-1.55, -0.54, 0.48, 1.5][row] + (r() - 0.5) * 0.24, x = BED.x + (r() - 0.5) * 3.4
    const a = r() * 3.14, l = 0.05 + r() * 0.08, dx = Math.cos(a) * l, dz = Math.sin(a) * l, w = 0.007, k = at.length / 3
    c.set(['#c9ad72', '#b89a62', '#d6bf8a'][i % 3])
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(x + dx * s - Math.sin(a) * w * t, 0.062 + r() * 0.012, z + dz * s + Math.cos(a) * w * t)
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(idx)
  const m = new THREE.Mesh(g, lambert({ vertexColors: true }))
  m.receiveShadow = true
  return m
}

export function makeCropBeds() {
  const group = new THREE.Group()
  group.position.set(COTTAGE.x, 0, COTTAGE.z)
  group.rotation.y = COTTAGE.turn
  const ground = (x: number, z: number) => { const w = fromYard(x, z); return height(w.x, w.z) }

  // ── ridges of crumbly earth, darker where they are wet
  const long = 96, round = 12, r = rng(77), at: number[] = [], idx: number[] = [], tone: number[] = []
  BED.rows.forEach((dz, row) => {
    for (let i = 0; i <= long; i++) for (let j = 0; j <= round; j++) {
      const t = i / long, x = BED.x + (t - 0.5) * 3.42, end = Math.pow(1 - Math.abs(t * 2 - 1) ** 14, 0.5), a = (j / round) * Math.PI
      const plot = Math.abs((((x - BED.x) / BED.step + 0.5 * (BED.across % 2 ? 1 : 0)) % 1 + 1) % 1 - 0.5) * 2 // 0 in the middle of a plot, 1 between two
      const lump = Math.sin(x * 11 + row * 2 + a * 2) * 0.012 + Math.sin(x * 23 + a * 5) * 0.007 + (r() - 0.5) * 0.03
      const rad = (0.35 - plot * 0.035 + lump) * (0.35 + 0.65 * end), z = BED.z + dz + Math.cos(a) * rad
      at.push(x, ground(x, z) - 0.03 + Math.sin(a) * (TOP + 0.035 - plot * 0.022 + lump) * end, z)
      tone.push(0.84 + r() * 0.32 + (Math.sin(a) - 0.7) * 0.12)
      if (i < long && j < round) { const k = row * (long + 1) * (round + 1) + i * (round + 1) + j; idx.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2) }
    }
  })
  const earth = new THREE.BufferGeometry()
  earth.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  earth.setAttribute('color', new THREE.Float32BufferAttribute(new Array(at.length).fill(1), 3))
  earth.setIndex(idx)
  earth.computeVertexNormals()
  const beds = new THREE.Mesh(earth, lambert({ vertexColors: true }))
  beds.castShadow = beds.receiveShadow = true
  group.add(beds)
  group.add(makeFurrows(ground))
  const DRY = new THREE.Color('#93775d'), WET = new THREE.Color('#523c30'), damp = PLOTS.map(() => 0), wanted = PLOTS.map(() => 0), tint = new THREE.Color()
  function paintSoil() {
    const col = earth.attributes.color as THREE.BufferAttribute, per = (long + 1) * (round + 1)
    for (let k = 0; k < col.count; k++) {
      const row = Math.floor(k / per), x = at[k * 3]
      let w = 0
      for (let i = 0; i < BED.across; i++) {
        const p = row * BED.across + i, d = Math.abs(x - PLOTS[p].x + Math.sin(at[k * 3 + 2] * 19) * 0.03)
        w = Math.max(w, damp[p] * (1 - THREE.MathUtils.smoothstep(d, 0.3, 0.46)))
      }
      tint.copy(DRY).lerp(WET, w).multiplyScalar(tone[k])
      col.setXYZ(k, tint.r, tint.g, tint.b)
    }
    col.needsUpdate = true
  }
  paintSoil()

  // ── every plant in the patch, drawn in one go
  const shapes = Object.entries(LOOKS as Record<string, Model>).map(([id, m]) => ({ id, stages: Array.from({ length: STAGES }, (_, stage) => {
    const s = new Sculpt(id.length * 97 + stage)
    if (stage) m.grow(s, stage)
    else sown(s, m.seed, m.tag)
    return s.build()
  }) }))
  const rustle = { value: new THREE.Vector3() }
  const mat = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
    vec4 root = modelMatrix * batchingMatrix * vec4(0.,0.,0.,1.);
    float up = max(0., transformed.y);
    // asleep in the mist, plants hang their heads
    transformed.y *= mix(.78, 1., 1.-smoothstep(uR-9., uR-1., distance(root.xz,uC)));
    float stir = 1. + 3.*rustle.z*(1.-smoothstep(.5,1.2,distance(root.xz,rustle.xy)));
    transformed.x += (sin(uTime*1.5+root.x*1.9+root.z)*.055 + sin(uTime*4.1+position.x*8.+root.z*3.)*.016)*up*stir;
    transformed.z += (sin(uTime*1.2+root.z*1.7)*.04 + sin(uTime*3.7+position.z*9.+root.x*3.)*.016)*up*stir;`, 'uniform vec3 rustle;')
  const base = mat.onBeforeCompile
  mat.onBeforeCompile = (s, rn) => {
    base.call(mat, s, rn)
    s.uniforms.rustle = rustle
    s.vertexShader = s.vertexShader.replace('vWp = (modelMatrix * mw).xyz;', 'vWp = (modelMatrix * batchingMatrix * mw).xyz;')
  }
  softLeaf(mat, 'crops')
  const all = shapes.flatMap((s) => s.stages), plants = new THREE.BatchedMesh(PLOTS.length, all.reduce((n, g) => n + g.attributes.position.count, 0), 0, mat)
  const ids = new Map(shapes.map((s) => [s.id, s.stages.map((g) => plants.addGeometry(g))]))
  plants.castShadow = plants.receiveShadow = true
  plants.sortObjects = false
  plants.frustumCulled = false // each plant is checked on its own instead
  group.add(plants)
  const o = new THREE.Object3D()
  const slots = PLOTS.map((p, i) => {
    const id = plants.addInstance(0)
    plants.setVisibleAt(id, false)
    return { id, x: p.x, z: p.z, y: ground(p.x, p.z) + TOP, turn: rng(i * 13 + 5)() * 6.283, key: '', size: 1, spring: 0, speed: 0, crop: '', drawn: NaN }
  })

  // ── a soft ring around the plot you would use
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.29, 0.315, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3d2', transparent: true, opacity: 0, depthWrite: false }))
  ring.scale.z = 0.92
  group.add(ring)

  // ── the watering can, while it is in use
  const can = new THREE.Group(), tin = plain({ color: '#86a9a5' })
  const piece = (g: THREE.BufferGeometry, x: number, y: number, turn = 0) => { const m = new THREE.Mesh(g, tin); m.position.set(x, y, 0); m.rotation.z = turn; m.castShadow = true; can.add(m) }
  piece(new THREE.CylinderGeometry(0.105, 0.12, 0.2, 14), 0, 0)
  piece(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), 0, 0.1)
  piece(new THREE.CylinderGeometry(0.014, 0.024, 0.28, 8), 0.19, 0.05, -0.85)
  piece(new THREE.CylinderGeometry(0.04, 0.016, 0.03, 10), 0.3, 0.15, -0.85)
  can.visible = false

  return {
    group, can,
    /** The ridges, as lines to walk beside. */
    rails: BED.rows.map((dz) => ({ from: fromYard(BED.x - 1.35, BED.z + dz), to: fromYard(BED.x + 1.35, BED.z + dz), r: 0.09 })),
    /** Where each plot is in the world. */
    spots: PLOTS.map((p) => ({ ...fromYard(p.x, p.z), y: ground(p.x, p.z) + TOP })),
    show(plot: number, what: Shown, wet: number) {
      const s = slots[plot], id = what && ids.get(what.crop)?.[what.stage]
      const key = what && id !== undefined ? what.crop + what.stage : ''
      if (key !== s.key) {
        s.key = key
        s.crop = what?.crop ?? ''
        s.drawn = NaN
        plants.setVisibleAt(s.id, !!key)
        if (id !== undefined && id !== null) plants.setGeometryIdAt(s.id, id)
      }
      if (what) { // a little growth inside each stage too, so nothing stands still for long
        const part = what.stage >= STAGES - 1 ? 1 : (what.progress * (STAGES - 1)) % 1
        s.size = what.stage === 0 ? 1 : 0.9 + 0.12 * part
      }
      wanted[plot] = wet > 0 ? 0.35 + 0.65 * Math.min(1, wet * 2.5) : 0
    },
    /** A gentle bounce, for a new stage or a fresh seed. */
    bounce(plot: number) { slots[plot].spring = -0.4; slots[plot].speed = 3.5; slots[plot].drawn = NaN },
    aim(plot: number | null) {
      ring.visible = plot !== null
      if (plot !== null) ring.position.set(slots[plot].x, slots[plot].y + 0.035, slots[plot].z)
    },
    update(dt: number, player: { x: number; z: number }, speed: number) {
      rustle.value.set(player.x, player.z, rustle.value.z + (Math.min(1, speed / 3) - rustle.value.z) * Math.min(1, dt * 5))
      ;(ring.material as THREE.MeshBasicMaterial).opacity += ((ring.visible ? 0.6 : 0) - (ring.material as THREE.MeshBasicMaterial).opacity) * Math.min(1, dt * 8)
      for (const s of slots) {
        if (!s.key) continue
        for (let left = Math.min(dt, 0.1); left > 0; left -= 0.016) { const h = Math.min(left, 0.016); s.speed += (-s.spring * 190 - s.speed * 11) * h; s.spring += s.speed * h }
        if (Math.abs(s.spring) + Math.abs(s.speed) * 0.1 < 0.002) s.spring = s.speed = 0
        const now = s.size + s.spring
        if (Math.abs(now - s.drawn) < 0.0015) continue
        s.drawn = now
        const faces = s.key.endsWith('0') || (LOOKS as Record<string, Model>)[s.crop]?.faces // name tags do too
        o.position.set(s.x, s.y, s.z)
        o.rotation.y = faces ? (s.turn - 3.14) * 0.16 : s.turn
        o.scale.set(s.size - s.spring * 0.45, now, s.size - s.spring * 0.45)
        o.updateMatrix()
        plants.setMatrixAt(s.id, o.matrix)
      }
      let moved = false
      damp.forEach((d, i) => {
        if (Math.abs(wanted[i] - d) < 0.01) return
        damp[i] += THREE.MathUtils.clamp(wanted[i] - d, -dt * 0.8, dt * 1.6)
        moved = true
      })
      if (moved) paintSoil()
    },
  }
}
export type CropBeds = ReturnType<typeof makeCropBeds>
