import * as THREE from 'three'
import { plain as lambert } from '../world/mist'
import { COTTAGE, PLAY, POND, height } from '../world/terrain'
import type { Circle } from '../world/plants'

export class Player {
  group = new THREE.Group()
  pos = this.group.position
  speed = 0
  /** >0 while an axe swing plays */
  swing = 0
  stride = 0
  /** true while the player is pushing against the edge of the mist */
  atEdge = false
  private body = new THREE.Group()
  private legs: THREE.Group[] = []
  private arms: THREE.Group[] = []
  private scarf: THREE.Mesh
  private carried = new THREE.Group()
  private heading = 2.6
  private eyes: THREE.Mesh[] = []

  constructor() {
    const skin = lambert({ color: '#f0c39d' }), coat = lambert({ color: '#b8664f' }), trousers = lambert({ color: '#66707c' })
    const boot = lambert({ color: '#5a4030' }), hair = lambert({ color: '#7d4a35' }), red = lambert({ color: '#dcbd78' }), metal = lambert({ color: '#b9c0c4' })
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = true
      p.add(o)
      return o
    }
    const b = this.body
    // a flared coat, a big head and simple features read well from a distance
    add(b, new THREE.LatheGeometry([[0, 0.5], [0.33, 0.5], [0.34, 0.55], [0.27, 0.85], [0.22, 1.08], [0.12, 1.18], [0, 1.2]].map(([a, c]) => new THREE.Vector2(a, c)), 24), coat)
    add(b, new THREE.TorusGeometry(0.17, 0.075, 10, 22).rotateX(Math.PI / 2), red, 0, 1.17, 0)
    this.scarf = add(b, new THREE.BoxGeometry(0.13, 0.42, 0.045).translate(0, -0.2, 0), red, 0.08, 1.15, -0.2)
    // knitted bands on the scarf, coat toggles and a small canvas pack
    const wool = lambert({ color: '#c89f5c' }), toggle = lambert({ color: '#f3e2bf' }), pack = lambert({ color: '#8a8f68' }), strap = lambert({ color: '#6b4a34' })
    for (const y of [-0.08, -0.2, -0.32]) add(this.scarf, new THREE.BoxGeometry(0.135, 0.05, 0.05), wool, 0, y, 0)
    for (const y of [0.68, 0.82, 0.96]) add(b, new THREE.CapsuleGeometry(0.014, 0.06, 3, 8).rotateZ(Math.PI / 2), toggle, 0, y, 0.33 - (y - 0.62) * 0.26)
    add(b, new THREE.TorusGeometry(0.335, 0.022, 8, 28).rotateX(Math.PI / 2), wool, 0, 0.54, 0)
    add(b, new THREE.SphereGeometry(0.2, 18, 14).scale(0.95, 1.05, 0.62), pack, 0, 0.88, -0.27)
    add(b, new THREE.SphereGeometry(0.17, 16, 10, 0, 6.29, 0, 1.5).scale(1.12, 0.6, 0.8), strap, 0, 0.98, -0.28)
    add(b, new THREE.CapsuleGeometry(0.06, 0.3, 4, 10).rotateZ(Math.PI / 2), wool, 0, 1.12, -0.29)
    for (const s of [-1, 1]) add(b, new THREE.TorusGeometry(0.15, 0.018, 6, 16, 3.3).rotateY(Math.PI / 2).rotateX(-0.2), strap, s * 0.13, 0.95, 0.06)
    const head = new THREE.Group()
    head.position.y = 1.45
    b.add(head)
    add(head, new THREE.SphereGeometry(0.27, 28, 20).scale(1, 0.96, 0.96), skin)
    add(head, new THREE.SphereGeometry(0.295, 28, 16, 0, 6.29, 0, 1.75), hair, 0, 0.03, -0.035).rotation.x = -0.42
    add(head, new THREE.SphereGeometry(0.12, 14, 10), hair, 0, 0.27, -0.13)
    for (let i = 0; i < 5; i++) add(head, new THREE.TorusGeometry(0.29 - i * i * 0.011, 0.02, 6, 30).rotateX(Math.PI / 2 - 0.42), i % 2 ? hair : wool, 0, 0.075 + i * 0.047, -0.045 - i * 0.016)
    const eye = lambert({ color: '#33241d' }), blush = lambert({ color: '#ee9f86' })
    for (const s of [-1, 1]) {
      this.eyes.push(add(head, new THREE.SphereGeometry(0.03, 10, 8).scale(1, 1.35, 0.5), eye, s * 0.095, 0, 0.249))
      add(head, new THREE.SphereGeometry(0.042, 10, 8).scale(1, 0.6, 0.3), blush, s * 0.15, -0.075, 0.213)
      const leg = new THREE.Group()
      leg.position.set(s * 0.12, 0.56, 0)
      add(leg, new THREE.CapsuleGeometry(0.085, 0.28, 4, 10), trousers, 0, -0.2, 0)
      add(leg, new THREE.SphereGeometry(0.12, 14, 10).scale(0.95, 0.8, 1.35), boot, 0, -0.47, 0.035)
      const arm = new THREE.Group()
      arm.position.set(s * 0.23, 1.06, 0)
      add(arm, new THREE.CapsuleGeometry(0.075, 0.28, 4, 10), coat, s * 0.03, -0.17, 0)
      add(arm, new THREE.SphereGeometry(0.075, 12, 10), skin, s * 0.03, -0.4, 0)
      b.add(leg, arm)
      this.legs.push(leg)
      this.arms.push(arm)
    }
    const axe = new THREE.Group()
    add(axe, new THREE.CylinderGeometry(0.02, 0.025, 0.72, 8), boot)
    add(axe, new THREE.BoxGeometry(0.035, 0.17, 0.24), metal, 0, 0.29, 0.09)
    axe.position.set(0.03, -0.42, 0.2)
    axe.rotation.x = 1.35
    this.arms[1].add(axe)
    const bark = lambert({ color: '#7a5638' })
    for (let i = 0; i < 4; i++) {
      const l = add(this.carried, new THREE.CylinderGeometry(0.075, 0.075, 0.62, 9).rotateZ(Math.PI / 2), bark, 0, 0.8 + ((i / 2) | 0) * 0.14, -0.5 - (i % 2) * 0.13)
      l.visible = false
    }
    b.add(this.carried)
    head.scale.setScalar(0.88)
    this.group.add(b)
    this.pos.set(1.5, 0, 12)
    this.pos.y = height(this.pos.x, this.pos.z)
  }

  carry(n: number) {
    this.carried.children.forEach((l, i) => (l.visible = i < n))
  }
  face(x: number, z: number) {
    this.heading = Math.atan2(x - this.pos.x, z - this.pos.z)
  }

  /** dir is in world space, already turned to match the camera. Returns true on a footfall. */
  update(dt: number, time: number, dir: THREE.Vector3, amount: number, run: boolean, solids: Circle[]) {
    const want = amount * (run ? 6.2 : 3.6)
    this.speed += (want - this.speed) * Math.min(1, dt * 9)
    if (amount > 0.05) this.heading = Math.atan2(dir.x, dir.z)
    let turn = this.heading - this.group.rotation.y
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    this.group.rotation.y += turn * Math.min(1, dt * 11)

    const nx = this.pos.x + Math.sin(this.group.rotation.y) * this.speed * dt
    const nz = this.pos.z + Math.cos(this.group.rotation.y) * this.speed * dt
    this.pos.x = nx
    this.pos.z = nz
    for (const c of solids) this.pushOut(c.x, c.z, c.r + 0.3)
    this.pushOut(POND.x, POND.z, POND.r - 1.4)
    this.cottage()
    const ex = this.pos.x - PLAY.x, ez = this.pos.z - PLAY.z, e = Math.hypot(ex, ez)
    this.atEdge = e > PLAY.r - 0.5
    if (e > PLAY.r) {
      this.pos.x = PLAY.x + (ex / e) * PLAY.r
      this.pos.z = PLAY.z + (ez / e) * PLAY.r
    }
    this.pos.y += (height(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 16)

    for (const e of this.eyes) e.scale.y = time % 3.7 < 0.12 ? 0.1 : 1
    // walk cycle
    const before = Math.sin(this.stride)
    this.stride += this.speed * dt * 2.7
    const w = Math.min(1, this.speed / 3.4), s = Math.sin(this.stride)
    this.legs[0].rotation.x = s * 0.75 * w
    this.legs[1].rotation.x = -s * 0.75 * w
    this.arms[0].rotation.x = -s * 0.6 * w
    this.arms[1].rotation.x = s * 0.6 * w
    this.arms[0].rotation.z = -0.16
    this.arms[1].rotation.z = 0.16
    this.body.position.y = Math.abs(Math.cos(this.stride)) * 0.055 * w + Math.sin(time * 2) * 0.008
    this.body.rotation.x = w * (run ? 0.16 : 0.06)
    this.scarf.rotation.x = 0.2 + w * 0.8 + Math.sin(time * 5) * 0.1 * (0.4 + w)
    if (this.swing > 0) {
      this.swing = Math.max(0, this.swing - dt / 0.52)
      const k = 1 - this.swing
      this.arms[1].rotation.x = k < 0.5 ? -2.5 * Math.sin(k * Math.PI) : -2.5 + (k - 0.5) * 4.4
      this.body.rotation.x = k < 0.5 ? -0.12 : 0.2 * (1 - k) * 2
    }
    return before * Math.sin(this.stride) < 0 && w > 0.2
  }

  private pushOut(x: number, z: number, r: number) {
    const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz)
    if (d < r && d > 0.0001) {
      this.pos.x = x + (dx / d) * r
      this.pos.z = z + (dz / d) * r
    }
  }
  private cottage() {
    const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
    const dx = this.pos.x - COTTAGE.x, dz = this.pos.z - COTTAGE.z
    let lx = dx * c - dz * s, lz = dx * s + dz * c
    const hx = 3.65, hz = 2.8
    if (Math.abs(lx) > hx || Math.abs(lz) > hz) return
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx) * hx
    else lz = Math.sign(lz) * hz
    this.pos.x = COTTAGE.x + lx * c + lz * s
    this.pos.z = COTTAGE.z - lx * s + lz * c
  }
}
