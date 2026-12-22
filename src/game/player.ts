import * as THREE from 'three'
import { COTTAGE, PLAY, POND, height } from '../world/terrain'
import type { Circle } from '../world/plants'
import { makeRig } from './rig'
import { pose } from './animate'

export class Player {
  group = new THREE.Group()
  pos = this.group.position
  speed = 0
  /** >0 while an axe swing plays */
  swing = 0
  stride = 0
  /** true while the player is pushing against the edge of the mist */
  atEdge = false
  readonly rig = makeRig()
  private heading = 2.6

  constructor() {
    this.group.add(this.rig.body)
    this.pos.set(1.5, 0, 12)
    this.pos.y = height(this.pos.x, this.pos.z)
  }

  carry(n: number) {
    this.rig.logs.forEach((l, i) => (l.visible = i < n))
    this.rig.carried.visible = n > 0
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

    return pose(this.rig, this, dt, time)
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
