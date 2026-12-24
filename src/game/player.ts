import * as THREE from 'three'
import { COTTAGE, PLAY, ground, stayAshore } from '../world/terrain'
import { COTTAGE_RECIPE } from '../world/house/recipe'
import type { Circle } from '../world/plants'
import { makeRig } from './rig'
import { ease, travel, smooth, wrap } from '../../engine/motion/index.ts'
import { Animator } from './animate'
import type { Spot } from './animate'
import { MOVES } from './moves'
import type { MoveName } from './moves'

const PIVOT = { ease: 11, most: 12, slow: 0.6 }
const WALK = 2.4, RUN = 5.2

export class Player {
  group = new THREE.Group()
  pos = this.group.position
  speed = 0
  atEdge = false
  readonly rig = makeRig()
  private animator: Animator
  private heading = 2.6
  private approach: { x: number; z: number; reach: number; left: number; start: () => void } | null = null
  private move: MoveName | null = null

  constructor(calm = false) {
    this.animator = new Animator(this.rig, calm)
    this.group.add(this.rig.body)
    this.pos.set(1.5, 0, 12)
    this.pos.y = ground(this.pos.x, this.pos.z)
  }

  carry(n: number) {
    this.rig.logs.forEach((l, i) => (l.visible = i < n))
    this.rig.carried.visible = n > 0
  }
  place(x: number, z: number, yaw: number) {
    this.pos.set(x, ground(x, z), z)
    this.heading = this.group.rotation.y = yaw
  }
  face(x: number, z: number) {
    this.heading = Math.atan2(x - this.pos.x, z - this.pos.z)
  }
  set interest(at: Spot | null) { this.animator.interest = at }

  act(name: MoveName, at?: Spot, on?: (event: string) => void) {
    this.approach?.start()
    const move = MOVES[name]
    this.move = name
    const start = () => { this.approach = null; this.animator.actions.play(name, move, on) }
    if (at) this.face(at.x, at.z)
    if (at && move.reach && Math.hypot(at.x - this.pos.x, at.z - this.pos.z) > move.reach + 0.1) this.approach = { x: at.x, z: at.z, reach: move.reach, left: 0.7, start }
    else start()
  }
  get doing() { return this.move }
  get busy() {
    if (!this.move) return false
    const lock = MOVES[this.move].lock ?? 0
    return lock > 0 && (!!this.approach || (this.animator.actions.current === this.move && this.animator.actions.time < lock))
  }

  update(dt: number, time: number, dir: THREE.Vector3, amount: number, run: boolean, solids: Circle[]) {
    let want = amount * (run ? RUN : WALK), quick = want > this.speed ? 7 : 9
    if (amount > 0.05) {
      this.heading = Math.atan2(dir.x, dir.z)
      this.approach?.start()
    } else if (this.approach) {
      const a = this.approach, far = Math.hypot(a.x - this.pos.x, a.z - this.pos.z) - a.reach
      this.face(a.x, a.z)
      want = Math.min(3, Math.max(0, far) * 8)
      quick = 12
      if (far < 0.12 || (a.left -= dt) < 0) a.start()
    }
    const round = Math.abs(wrap(this.heading - this.group.rotation.y))
    want *= 1 - PIVOT.slow * smooth(0.9, 2.4, round)
    const went = travel(this.speed, want, quick, dt)
    this.speed = ease(this.speed, want, quick, dt)
    const from = this.group.rotation.y
    const swing = wrap(this.heading - from) * (1 - Math.exp(-PIVOT.ease * dt)), most = PIVOT.most * dt
    this.group.rotation.y = from + Math.max(-most, Math.min(most, swing))
    const way = (from + this.group.rotation.y) / 2

    const nx = this.pos.x + Math.sin(way) * went
    const nz = this.pos.z + Math.cos(way) * went
    this.pos.x = nx
    this.pos.z = nz
    for (const c of solids) this.pushOut(c.x, c.z, c.r + 0.3, c.slip)
    stayAshore(this.pos)
    this.cottage()
    const ex = this.pos.x - PLAY.x, ez = this.pos.z - PLAY.z, e = Math.hypot(ex, ez)
    this.atEdge = e > PLAY.r - 0.5
    if (e > PLAY.r) {
      this.pos.x = PLAY.x + (ex / e) * PLAY.r
      this.pos.z = PLAY.z + (ez / e) * PLAY.r
    }
    this.pos.y = ease(this.pos.y, ground(this.pos.x, this.pos.z), 32, dt)

    const playing = this.animator.actions.current
    if (!this.approach && playing !== this.move) this.move = null
    return this.animator.update(dt, time, { x: this.pos.x, y: this.pos.y, z: this.pos.z, yaw: this.group.rotation.y }, this.move)
  }

  private pushOut(x: number, z: number, r: number, slip = false) {
    const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz)
    if (d < r && d > 0.0001) {
      this.pos.x = x + (dx / d) * r
      this.pos.z = z + (dz / d) * r
      if (slip) {
        const side = Math.sin(this.heading) * dz - Math.cos(this.heading) * dx < 0 ? -1 : 1
        this.pos.x += (dz / d) * (r - d) * side
        this.pos.z -= (dx / d) * (r - d) * side
      }
    }
  }
  private cottage() {
    const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
    const dx = this.pos.x - COTTAGE.x, dz = this.pos.z - COTTAGE.z
    let lx = dx * c - dz * s, lz = dx * s + dz * c
    const { width, depth } = COTTAGE_RECIPE.size, hx = width / 2 + 0.45, hz = depth / 2 + 0.5
    if (Math.abs(lx) > hx || Math.abs(lz) > hz) return
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx) * hx
    else lz = Math.sign(lz) * hz
    this.pos.x = COTTAGE.x + lx * c + lz * s
    this.pos.z = COTTAGE.z - lx * s + lz * c
  }
}
