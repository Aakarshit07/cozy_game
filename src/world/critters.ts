import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { float } from '../../engine/water/index.ts'
import { plain } from './mist'
import { PLAY, POND, WATER_Y, fromYard, height, pathDistance, shoreDistance, COTTAGE } from './terrain'

const part = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = true
  p.add(o)
  return o
}
const ball = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 18, 14).scale(x, y, z)

/** A ginger cat who has claimed the doorstep. */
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
  const w = fromYard(1.28, 2.95)
  g.position.set(w.x, 0.16, w.z)
  g.rotation.y = COTTAGE.turn + 0.25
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
      // watches you while you are close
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

/** Small birds that peck in the grass and flit away when you come close. */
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
    const wings = [-1, 1].map((s) => part(g, ball(0.08, 0.95, 0.12, 0.65).translate(s * 0.07, 0, 0), coat, s * 0.05, 0.16, -0.01))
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

/** One duck as a single painted shape, so a whole family costs four draws. */
function duck(coat: string, cheek: string) {
  const parts: THREE.BufferGeometry[] = [], c = new THREE.Color()
  const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    g.translate(x, y, z).deleteAttribute('uv')
    c.set(color)
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
    parts.push(g)
  }
  const bit = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 10, 7).scale(x, y, z)
  add(ball(0.2, 0.85, 0.65, 1.25), coat, 0, 0.08, 0)
  add(ball(0.115), coat, 0, 0.32, 0.17)
  add(bit(0.075, 0.8, 1.4, 0.8), coat, 0, 0.2, 0.15)
  add(bit(0.05, 1, 0.4, 1.3), '#f09a3a', 0, 0.3, 0.29)
  add(new THREE.ConeGeometry(0.07, 0.14, 8).rotateX(-1), coat, 0, 0.16, -0.25)
  for (const s of [-1, 1]) {
    add(bit(0.013), '#33241d', s * 0.07, 0.35, 0.26)
    add(bit(0.13, 0.3, 0.6, 1.15), cheek, s * 0.15, 0.12, -0.02)
  }
  return mergeGeometries(parts)
}

/** The mother: a long low body, a folded wing in three layers, a curved neck and an upturned tail. */
function motherDuck() {
  const parts: THREE.BufferGeometry[] = [], c = new THREE.Color(), low = new THREE.Color()
  const add = (g: THREE.BufferGeometry, top: string, under = top) => {
    g.deleteAttribute('uv')
    c.set(top); low.set(under)
    const n = g.attributes.normal, out: number[] = []
    for (let i = 0; i < n.count; i++) new THREE.Color().copy(low).lerp(c, THREE.MathUtils.smoothstep(n.getY(i), -0.5, 0.6)).toArray(out, i * 3)
    g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3))
    parts.push(g)
  }
  const bit = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 10, 7).scale(x, y, z)
  const body = ball(1), p = body.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), back = Math.max(0, -z)
    p.setXYZ(i, x * 0.155 * (1 - back * back * 0.6), y * 0.115 * (1 - back * back * 0.55) + back * back * 0.1 + 0.055, z * 0.31)
  }
  body.computeVertexNormals()
  add(body, '#f4e8d4', '#cdb795')
  const neck = new THREE.CatmullRomCurve3([[0, 0.06, 0.17], [0, 0.17, 0.235], [0, 0.27, 0.215], [0, 0.345, 0.225]].map((v) => new THREE.Vector3(...v)))
  add(new THREE.TubeGeometry(neck, 8, 0.056, 10), '#f8efe0', '#e2d2b6')
  add(ball(0.078, 0.88, 0.92, 1.12).translate(0, 0.36, 0.245), '#fbf4e8', '#e8dac2')
  add(bit(0.05, 0.72, 0.3, 1.35).rotateX(0.16).translate(0, 0.342, 0.35), '#e59236', '#c97527')
  for (const s of [-1, 1]) {
    add(bit(0.012).translate(s * 0.06, 0.378, 0.285), '#33241d')
    for (let k = 0; k < 3; k++) add(bit(1, 0.03, 0.062 - k * 0.012, 0.15 - k * 0.012).rotateX(0.16 + k * 0.05).rotateY(s * 0.13).translate(s * (0.133 - k * 0.008), 0.105 + k * 0.012, -0.03 - k * 0.075), ['#ead9bd', '#d6bf9b', '#b99c76'][k], '#b89d79')
  }
  return mergeGeometries(parts)
}

/** A mother and her ducklings, who swim round the pond in a line. `ring` marks the water where they pass. */
export function makeDucks(ring: (x: number, z: number, strength: number) => void) {
  const group = new THREE.Group(), coat = plain({ vertexColors: true })
  const big = motherDuck(), small = duck('#ffd976', '#f5c75c')
  const ducks = [0, 1, 2, 3].map((i) => {
    const m = new THREE.Mesh(i ? small : big, coat)
    m.scale.setScalar(i ? 0.7 : 1.35)
    m.castShadow = true
    group.add(m)
    return { m, next: i * 0.7 }
  })
  // how far out they may swim in each direction: well clear of the reeds, evened out into one smooth loop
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
