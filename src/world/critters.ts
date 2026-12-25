import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { float } from '../../engine/water/index.ts'
import { blob, type Lump } from './blob'
import { plain } from './mist'
import { PLAY, POND, WATER_Y, NEIGHBOURS, besideHouse, fromYard, height, pathDistance, shoreDistance, COTTAGE } from './terrain'

const part = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = true
  p.add(o)
  return o
}
const ball = (r: number, x = 1, y = 1, z = 1, n = r < 0.05 ? 9 : r < 0.1 ? 11 : 16) => new THREE.SphereGeometry(r, n, Math.round(n * 0.72)).scale(x, y, z)

const CAT = { x: 6, z: 4.9, turn: -0.5 }
type Sitting = { body: Lump[]; head: Lump[]; tail: Lump[]; x: number; z: number; turn: number; scale: number; nose: string; ears: string }
const both = (l: Lump): Lump[] => [-1, 1].map((s) => ({ ...l, from: [l.from[0] * s, l.from[1], l.from[2]], to: l.to && [l.to[0] * s, l.to[1], l.to[2]], turn: (l.turn ?? 0) * s }))
const GINGER = { color: '#e59a4f', under: '#c9803c' }, CREAM = { color: '#fff0dc', under: '#e6cfae' }, STRIPE = { color: '#bf6f30', under: '#a95f28' }
const CAT_BODY: Lump[] = [
  { from: [0, 0.115, -0.1], size: [0.135, 0.12, 0.145], ...GINGER },
  { from: [0, 0.15, -0.09], to: [0, 0.3, 0.035], size: 0.115, end: 0.07, melt: 0.09, ...GINGER },
  { from: [0, 0.225, 0.062], size: [0.066, 0.1, 0.055], melt: 0.05, ...CREAM },
  ...both({ from: [0.105, 0.085, -0.055], size: [0.055, 0.085, 0.105], melt: 0.05, ...GINGER }),
  ...both({ from: [0.115, 0.024, 0.03], to: [0.112, 0.022, 0.075], size: 0.026, end: 0.027, melt: 0.03, ...CREAM }),
  ...both({ from: [0.047, 0.21, 0.055], to: [0.042, 0.055, 0.092], size: 0.042, end: 0.026, melt: 0.035, ...GINGER }),
  ...both({ from: [0.042, 0.04, 0.095], to: [0.042, 0.024, 0.125], size: 0.027, end: 0.027, melt: 0.02, ...CREAM }),
]
const CAT_HEAD: Lump[] = [
  { from: [0, 0, 0], size: [0.112, 0.094, 0.094], ...GINGER },
  ...both({ from: [0.062, -0.03, 0.03], size: [0.054, 0.045, 0.05], melt: 0.05, ...GINGER }),
  ...both({ from: [0.024, -0.036, 0.083], size: [0.032, 0.026, 0.03], melt: 0.025, ...CREAM }),
  { from: [0, -0.058, 0.07], size: [0.028, 0.02, 0.028], melt: 0.02, ...CREAM },
  ...both({ from: [0.066, 0.055, -0.005], to: [0.094, 0.145, -0.012], size: 0.042, end: 0.008, melt: 0.03, ...GINGER }),
  { from: [0, 0.088, 0.03], to: [0, 0.06, 0.077], size: 0.011, end: 0.007, melt: 0.01, ...STRIPE },
  ...both({ from: [0.03, 0.086, 0.028], to: [0.026, 0.062, 0.07], size: 0.01, end: 0.006, melt: 0.01, ...STRIPE }),
]
const TAIL_PATH = [[0, 0.05, -0.2], [0.09, 0.036, -0.23], [0.17, 0.033, -0.17], [0.2, 0.033, -0.07], [0.19, 0.033, 0.03], [0.15, 0.033, 0.1]]
const CAT_TAIL: Lump[] = TAIL_PATH.slice(1).map((to, i): Lump => ({ from: TAIL_PATH[i] as [number, number, number], to: to as [number, number, number], size: 0.036 - i * 0.002, end: 0.034 - i * 0.002, melt: 0.02, ...(i === 4 ? CREAM : i === 2 ? STRIPE : GINGER) }))

const RUST = '#c4622c', DUSK = '#5a3a2e'
const foxy = (all: Lump[]) => all.map((l) => (l.color === CREAM.color && l.from[1] < 0.06 ? { ...l, color: DUSK, under: DUSK } : l.color === CREAM.color ? l : { ...l, color: RUST, under: '#a44e22' }))
const FOX = {
  body: foxy(CAT_BODY),
  head: [...foxy(CAT_HEAD), { from: [0, -0.024, 0.07], to: [0, -0.032, 0.135], size: 0.042, end: 0.02, melt: 0.04, ...CREAM } as Lump],
  tail: [...foxy(CAT_TAIL).map((l) => ({ ...l, size: typeof l.size === 'number' ? l.size * 1.75 : l.size, end: l.end && l.end * 1.9 })), { from: TAIL_PATH[TAIL_PATH.length - 1], size: 0.062, melt: 0.05, ...CREAM } as Lump],
}
export const FOXES = { house: 1, x: -6.4, z: 2.2 }
export function makeFoxes() {
  const place = (dx: number, dz: number, turn: number, scale: number) => makeSitter({ ...FOX, ...besideHouse(FOXES.house, FOXES.x + dx, FOXES.z + dz), turn: NEIGHBOURS[FOXES.house].turn + turn, scale, nose: '#2c2020', ears: '#4a2c22' })
  const all = [place(0, 0, 0.5, 1.45), place(0.62, 0.28, 0.1, 0.78), place(-0.45, 0.5, 0.9, 0.7)], group = new THREE.Group()
  group.add(...all.map((f) => f.group))
  return { group, x: all[0].x, z: all[0].z, solids: all.map((f, i) => ({ x: f.x, z: f.z, r: i ? 0.42 : 0.65, slip: true })), greet() { for (const f of all) f.pet() }, update(dt: number, time: number, x: number, z: number) { all.forEach((f, i) => f.update(dt, time + i * 1.7, x, z)) } }
}
export function makeCat() {
  const w = fromYard(CAT.x, CAT.z)
  return makeSitter({ body: CAT_BODY, head: CAT_HEAD, tail: CAT_TAIL, ...w, turn: COTTAGE.turn + CAT.turn, scale: 1.25, nose: '#e08a80', ears: '#e08a80' })
}
function makeSitter(it: Sitting) {
  const g = new THREE.Group(), fur = plain({ vertexColors: true }), dark = plain({ color: '#33241d' }), pink = plain({ color: it.ears }), nose = plain({ color: it.nose }), white = plain({ color: '#fffaf0' })
  const body = part(g, blob(it.body, 0.031), fur, 0, 0, 0)
  const head = new THREE.Group()
  head.position.set(0, 0.395, 0.06)
  g.add(head)
  part(head, blob(it.head, 0.0198), fur, 0, 0, 0)
  part(head, ball(0.011, 1.3, 0.85, 0.8), nose, 0, -0.016, it.nose === it.ears ? 0.112 : 0.158)
  const eyes = [-1, 1].map((s) => {
    const inner = part(head, new THREE.ConeGeometry(0.024, 0.062, 3).rotateY(Math.PI / 6).scale(1, 1, 0.35), pink, s * 0.078, 0.095, 0.022)
    inner.rotation.set(-0.12, s * 0.2, -s * 0.29)
    const eye = new THREE.Group()
    eye.position.set(s * 0.046, 0.012, 0.083)
    eye.rotation.y = s * 0.42
    head.add(eye)
    part(eye, ball(0.021, 0.95, 1.2, 0.5), dark, 0, 0, 0)
    part(eye, ball(0.006), white, 0.006, 0.01, 0.008)
    return eye
  })
  head.traverse((o) => { o.castShadow = o === head.children[0] })
  const tail = new THREE.Group()
  tail.position.set(TAIL_PATH[0][0], 0, TAIL_PATH[0][2])
  part(tail, blob(it.tail, 0.029), fur, 0, 0, -TAIL_PATH[0][2])
  g.add(tail)
  const w = { x: it.x, z: it.z }
  g.position.set(w.x, height(w.x, w.z) + 0.02, w.z)
  g.rotation.y = it.turn
  g.scale.setScalar(it.scale)
  let happy = 0
  return {
    group: g, x: w.x, z: w.z,
    pet() { happy = 3.2 },
    update(dt: number, time: number, px: number, pz: number) {
      happy = Math.max(0, happy - dt)
      body.scale.set(1 + Math.sin(time * (happy ? 6 : 2)) * 0.012, 1, 1 + Math.sin(time * (happy ? 6 : 2)) * 0.012)
      tail.rotation.y = 0.05 + Math.sin(time * 1.1) * 0.05
      const blink = happy > 0 || time % 4.3 < 0.13 ? 0.12 : 1
      for (const e of eyes) e.scale.y = blink
      let a = 0
      if (Math.hypot(px - w.x, pz - w.z) < 7) {
        a = Math.atan2(px - w.x, pz - w.z) - g.rotation.y
        a = THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -0.9, 0.9)
      }
      head.rotation.y += (a - head.rotation.y) * Math.min(1, dt * 3)
      head.rotation.z = happy ? Math.sin(time * 3) * 0.14 : 0
    },
  }
}

export function makeBirds() {
  const group = new THREE.Group()
  const spot = () => {
    for (;;) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * (PLAY.r - 8), x = PLAY.x + Math.cos(a) * d, z = PLAY.z + Math.sin(a) * d
      if (shoreDistance(x, z) > 1 && Math.hypot(x - COTTAGE.x, z - COTTAGE.z) > 9 && pathDistance(x, z) < 9) return new THREE.Vector3(x, height(x, z), z)
    }
  }
  const birds = Array.from({ length: 12 }, (_, i) => {
    const g = new THREE.Group(), coat = plain({ color: ['#6f9fc4', '#d9785a', '#b98f62'][i % 3] }), belly = plain({ color: '#fbe5c6' }), beak = plain({ color: '#efa83e' })
    part(g, ball(0.09, 0.9, 0.9, 1.25), coat, 0, 0.13, 0)
    part(g, ball(0.075, 0.9, 0.85, 1.1), belly, 0, 0.115, 0.03)
    part(g, ball(0.06), coat, 0, 0.22, 0.08)
    part(g, new THREE.ConeGeometry(0.016, 0.05, 6).rotateX(Math.PI / 2), beak, 0, 0.215, 0.155)
    part(g, new THREE.BoxGeometry(0.05, 0.012, 0.12), coat, 0, 0.14, -0.14)
    const wings = [-1, 1].map((s) => part(g, ball(0.08, 0.95, 0.12, 0.65, 8).translate(s * 0.07, 0, 0), coat, s * 0.05, 0.16, -0.01))
    g.position.copy(spot())
    group.add(g)
    return { g, wings, from: g.position.clone(), to: g.position.clone(), fly: 1, hop: Math.random() * 6 }
  })
  return {
    group,
    update(dt: number, time: number, p: THREE.Vector3, awake: boolean, night: number) {
      group.visible = awake && night < 0.6
      if (!group.visible) return false
      let startled = false
      for (const b of birds) {
        if (b.fly < 1) {
          b.fly = Math.min(1, b.fly + dt / 3.4)
          const k = b.fly
          b.g.position.lerpVectors(b.from, b.to, k)
          b.g.position.y += Math.sin(k * Math.PI) * 6.5
          b.g.rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z)
          const f = Math.sin(time * 34 + b.hop) * 0.95
          b.wings[0].rotation.z = f
          b.wings[1].rotation.z = -f
          continue
        }
        b.wings[0].rotation.z = 1.1
        b.wings[1].rotation.z = -1.1
        const h = Math.sin(time * 1.3 + b.hop)
        b.g.rotation.x = h > 0.6 ? Math.abs(Math.sin(time * 9)) * 0.7 : 0
        if (Math.hypot(b.g.position.x - p.x, b.g.position.z - p.z) < 4.2) {
          b.from.copy(b.g.position)
          do b.to.copy(spot()); while (b.to.distanceTo(p) < 12)
          b.g.rotation.x = 0
          b.fly = 0
          startled = true
        }
      }
      return startled
    },
  }
}


const MOTHER: Lump[] = [
  { from: [0, 0.07, -0.02], size: [0.15, 0.115, 0.25], color: '#f4e8d4', under: '#cdb795' },
  { from: [0, 0.1, 0.13], size: [0.112, 0.105, 0.115], melt: 0.1, color: '#f8efe0', under: '#dccaab' },
  { from: [0, 0.1, -0.19], to: [0, 0.2, -0.36], size: 0.075, end: 0.012, melt: 0.09, color: '#f0e2ca', under: '#c9b18c' },
  { from: [0, 0.13, 0.165], to: [0, 0.25, 0.212], size: 0.078, end: 0.05, melt: 0.1, color: '#f8efe0', under: '#e2d2b6' },
  { from: [0, 0.25, 0.212], to: [0, 0.335, 0.215], size: 0.05, end: 0.052, melt: 0.06, color: '#f8efe0', under: '#e2d2b6' },
  { from: [0, 0.362, 0.236], size: [0.066, 0.066, 0.08], melt: 0.07, color: '#fbf4e8', under: '#e8dac2' },
  ...both({ from: [0.128, 0.118, -0.06], size: [0.036, 0.066, 0.17], tilt: 0.2, turn: 0.13, melt: 0.03, color: '#e6d3b3', under: '#b99c76' }),
  ...both({ from: [0.098, 0.158, -0.215], size: [0.03, 0.026, 0.088], tilt: 0.3, turn: 0.3, melt: 0.05, color: '#c4a981', under: '#a88a62' }),
]
const DUCKLING: Lump[] = [
  { from: [0, 0.09, -0.01], size: [0.155, 0.125, 0.215], color: '#ffd976', under: '#e2aa4c' },
  { from: [0, 0.12, -0.16], to: [0, 0.185, -0.265], size: 0.07, end: 0.018, melt: 0.09, color: '#ffd976', under: '#e2aa4c' },
  { from: [0, 0.15, 0.105], to: [0, 0.27, 0.15], size: 0.09, end: 0.078, melt: 0.11, color: '#ffdf86', under: '#eebb5e' },
  { from: [0, 0.31, 0.16], size: [0.108, 0.104, 0.112], melt: 0.09, color: '#ffe08a', under: '#f0c062' },
  ...both({ from: [0.135, 0.13, -0.035], size: [0.034, 0.06, 0.12], tilt: 0.22, turn: 0.12, melt: 0.03, color: '#f7c95e', under: '#d99f42' }),
]
type Face = { eye: number[]; r: number; bill: number[]; wide: number }
function duck(body: Lump[], cell: number, f: Face) {
  const [bx, by, bz] = f.bill, w = f.wide
  const bill = blob([
    { from: [bx, by + w * 0.12, bz - w * 0.7], size: [w * 0.62, w * 0.5, w * 0.75], color: '#e59236', under: '#c97527' },
    { from: [bx, by, bz + w * 0.25], size: [w * 0.78, w * 0.24, w * 0.95], tilt: 0.1, melt: w * 0.6, color: '#eda04a', under: '#c97527' },
  ], w * 0.26)
  const eyes = both({ from: [f.eye[0], f.eye[1], f.eye[2]], size: 1, color: '' }).map((e) => {
    const g = new THREE.SphereGeometry(f.r, 10, 8).translate(...e.from)
    g.deleteAttribute('uv')
    const c = new THREE.Color('#33241d')
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
    return g
  })
  return mergeGeometries([blob(body, cell), bill, ...eyes])
}

export function makeDucks(ring: (x: number, z: number, strength: number) => void) {
  const group = new THREE.Group(), coat = plain({ vertexColors: true })
  const big = duck(MOTHER, 0.017, { eye: [0.056, 0.38, 0.274], r: 0.0115, bill: [0, 0.35, 0.33], wide: 0.044 }), small = duck(DUCKLING, 0.026, { eye: [0.078, 0.342, 0.226], r: 0.0145, bill: [0, 0.3, 0.282], wide: 0.05 })
  const ducks = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(i ? small : big, coat)
    m.scale.setScalar(i ? 0.7 : 1.35)
    m.castShadow = true
    group.add(m)
    return { m, next: i * 0.7 }
  })
  const N = 48, room = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2
    let d = 0.5
    while (d < POND.r && shoreDistance(POND.x + Math.cos(a) * d, POND.z + Math.sin(a) * d) < -1.7) d += 0.05
    return d
  })
  const loop = room.map((_, i) => { let s = 0; for (let k = -4; k <= 4; k++) s += room[(i + k + N) % N]; return Math.min(room[i], s / 9) * 0.9 })
  const at = (a: number, out: THREE.Vector3) => {
    const t = ((((a / (Math.PI * 2)) % 1) + 1) % 1) * N, i = Math.floor(t), f = t - i, d = loop[i % N] * (1 - f) + loop[(i + 1) % N] * f
    return out.set(POND.x + Math.cos(a) * d, WATER_Y - 0.02, POND.z + Math.sin(a) * d)
  }
  const ahead = new THREE.Vector3()
  return {
    group,
    update(dt: number, time: number, awake: boolean) {
      group.visible = awake
      if (!awake) return
      ducks.forEach((d, i) => {
        const a = time * 0.085 - i * 0.19, p = at(a, d.m.position), f = float(p.x, p.z, time)
        at(a + 0.12, ahead)
        d.m.rotation.set(f.leanX * 0.06, Math.atan2(ahead.x - p.x, ahead.z - p.z), f.leanZ * 0.06)
        p.y += f.y * 0.018
        if ((d.next -= dt) < 0) {
          ring(p.x, p.z, i ? 0.22 : 0.5)
          d.next = i ? 2.4 : 1.3
        }
      })
    },
  }
}
