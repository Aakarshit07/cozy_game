import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { float } from '../../engine/water/index.ts'
import { blob, type Lump } from './blob'
import { plain } from './mist'
import { PLAY, POND, WATER_Y, fromYard, height, pathDistance, shoreDistance, COTTAGE } from './terrain'

const part = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = true
  p.add(o)
  return o
}
const ball = (r: number, x = 1, y = 1, z = 1, n = r < 0.05 ? 9 : r < 0.1 ? 11 : 16) => new THREE.SphereGeometry(r, n, Math.round(n * 0.72)).scale(x, y, z)

const CAT = { x: 6, z: 4.9, turn: -0.5 }
export function makeCat() {
  const g = new THREE.Group(), fur = plain({ color: '#e59a4f' }), pale = plain({ color: '#fff0dc' }), dark = plain({ color: '#3a2a22' }), pink = plain({ color: '#e88f86' }), stripe = plain({ color: '#c87a38' })
  const body = part(g, ball(0.17, 0.9, 1.1, 1), fur, 0, 0.17, -0.02)
  part(g, ball(0.11, 0.85, 1.15, 0.6), pale, 0, 0.18, 0.1)
  for (const y of [0.14, 0.22, 0.29]) part(g, new THREE.TorusGeometry(0.135 - (y - 0.14) * 0.3, 0.018, 6, 16, 2.4).rotateX(Math.PI / 2).rotateY(2.8), stripe, 0, y, -0.045)
  const head = new THREE.Group()
  head.position.set(0, 0.41, 0.06)
  g.add(head)
  part(head, ball(0.125, 1.1, 0.95, 0.95), fur, 0, 0, 0)
  part(head, ball(0.055, 1.3, 0.8, 0.7), pale, 0, -0.035, 0.1)
  part(head, ball(0.014, 1.3, 0.8, 1), pink, 0, -0.015, 0.142)
  const eyes = [-1, 1].map((s) => {
    const ear = part(head, new THREE.ConeGeometry(0.05, 0.1, 4), fur, s * 0.08, 0.12, 0)
    ear.rotation.z = -s * 0.25
    part(g, ball(0.045, 0.9, 0.7, 1.3), pale, s * 0.065, 0.035, 0.13)
    return part(head, ball(0.02, 0.9, 1.25, 0.5), dark, s * 0.052, 0.02, 0.112)
  })
  const tail = new THREE.Group()
  for (let i = 0; i < 9; i++) part(tail, ball(0.036 - i * 0.0012), i > 6 ? pale : fur, Math.sin(i * 0.33) * 0.24, 0.035, -0.12 + i * 0.042)
  g.add(tail)
  const w = fromYard(CAT.x, CAT.z)
  g.position.set(w.x, height(w.x, w.z) + 0.02, w.z)
  g.rotation.y = COTTAGE.turn + CAT.turn
  g.scale.setScalar(1.15)
  let happy = 0
  return {
    group: g, x: w.x, z: w.z,
    pet() { happy = 3.2 },
    update(dt: number, time: number, px: number, pz: number) {
      happy = Math.max(0, happy - dt)
      body.scale.setScalar(1 + Math.sin(time * (happy ? 6 : 2)) * 0.014)
      tail.rotation.y = Math.sin(time * 1.1) * 0.12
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

const both = (l: Lump): Lump[] => [-1, 1].map((s) => ({ ...l, from: [l.from[0] * s, l.from[1], l.from[2]], turn: (l.turn ?? 0) * s }))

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
