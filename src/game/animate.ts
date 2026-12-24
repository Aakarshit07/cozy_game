import * as THREE from 'three'
import type { Rig } from './rig'
import { Actions, Spring, Walker, clamp, ease, hipCeiling, lerp, smooth, solveLeg, stride, wrap } from '../../engine/motion/index.ts'
import type { Leg, V3 } from '../../engine/motion/index.ts'
import { IDLES, LOWER } from './moves'
import type { MoveName } from './moves'
import { ground, rng } from '../world/terrain'

const UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0)
const HAND = new THREE.Vector3(0.014, -0.22, 0.04)
const BELT = new THREE.Vector3(0.262, 0.535, -0.035), HUNG = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, 0.1))

export type Spot = { x: number; z: number; y?: number }

function measure(rig: Rig): Leg {
  const box = new THREE.Box3(), part = new THREE.Box3(), foot = rig.feet[0]
  for (const o of foot.children) if (o instanceof THREE.Mesh && o.geometry.attributes.position?.count) {
    o.geometry.computeBoundingBox()
    o.updateMatrix()
    box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(o.matrix))
  }
  const ok = !box.isEmpty() && box.max.z > 0.05 && box.min.y < -0.02, sole = ok ? -box.min.y : 0.098
  return { thigh: -rig.shins[0].position.y, shin: sole - foot.position.y, heel: ok ? -box.min.z : 0.09, toe: (ok ? box.max.z : 0.18) * 0.75, ankle: sole }
}

const KNEES = { gap: 0.03, turn: 1 }

export class Animator {
  readonly actions = new Actions(LOWER)
  interest: Spot | null = null
  readonly walker: Walker
  private leg: Leg
  private hips: THREE.Vector3
  private arms: number[]
  private headY: number
  private lean = new Spring(8, 0.8); private tilt = new Spring(9, 0.75); private flow = new Spring(5, 0.55); private tail = new Spring(7, 0.35)
  private nod = new Spring(6); private look = new Spring(6); private load = new Spring(6); private whole = new Spring(14, 1, 1)
  private hang = new Spring(13, 0.5); private lead = new Spring(15); private peek = new Spring(20)
  private speed = 0
  private sink = 0
  private yaw = 0
  private random = rng(77)
  private still = 0
  private idle = 0
  private nextIdle = 5
  private glance = { x: 0, y: 0, until: 0 }
  private back = new THREE.Matrix4()
  private hip = new THREE.Vector3()
  private at = new THREE.Vector3()
  private along = new THREE.Vector3()
  private turn = new THREE.Quaternion()
  private spin = new THREE.Quaternion()
  private euler = new THREE.Euler()
  private drawn = 0
  private ready = 0
  private rig: Rig
  private calm: boolean

  constructor(rig: Rig, calm = false) {
    this.rig = rig
    this.calm = calm
    this.leg = measure(rig)
    this.hips = new THREE.Vector3(0, rig.legs[0].position.y, 0)
    this.arms = rig.arms.map((a) => a.position.y)
    rig.body.add(rig.axe)
    this.headY = rig.head.position.y
    this.walker = new Walker(this.leg, Math.abs(rig.legs[0].position.x), ground)
  }

  update(dt: number, time: number, b: { x: number; y: number; z: number; yaw: number }, doing: MoveName | null) {
    if (dt <= 0) return false
    const { rig, walker, actions } = this, on = (name: string, base: number) => actions.mix(name, base)
    actions.update(dt)
    actions.whole = this.whole.update(walker.moving ? 0 : 1, dt)
    walker.feet[0].rest = on('footL', 0)
    walker.feet[1].rest = on('footR', 0)
    walker.update(dt, b)
    const st = stride(walker.pace, this.leg), load = clamp(this.load.update(rig.carried.visible ? 0.45 + rig.logs.filter((l) => l.visible).length * 0.14 : 0, dt))
    const g = walker.body(load), turning = wrap(b.yaw - this.yaw) / dt, push = (walker.pace - this.speed) / dt
    this.yaw = b.yaw
    this.speed = walker.pace
    if (!walker.moving && !doing) this.wait(dt)
    else {
      this.still = 0
      if (actions.current === 'idle') actions.stop()
    }

    const ahead = this.lead.update(clamp(turning * 0.045, -0.38, 0.38), dt), peek = this.peek.update(clamp(turning * 0.05, -0.45, 0.45), dt)
    const breath = Math.sin(time * 1.9), rest = 1 - st.walk
    const tilt = this.tilt.update(clamp(-turning * walker.pace * 0.011, -0.2, 0.2), dt), lean = this.lean.update(g.pelvis.lean + clamp(push * 0.012, -0.12, 0.14), dt)
    const body = rig.body
    body.rotation.set(on('pitch', lean + breath * 0.006 * rest), on('twist', g.pelvis.twist + ahead), on('roll', g.pelvis.roll + tilt))
    const x = on('side', g.pelvis.sway - tilt * 0.25), y = -on('crouch', 0.007 - g.pelvis.bob) + breath * 0.0025 * rest, z = on('shift', 0)
    body.position.copy(this.hips).applyEuler(body.rotation).negate().add(this.hips).add(this.at.set(x, y, z))
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw), L = this.leg.thigh + this.leg.shin
    let room = 0.04
    walker.feet.forEach((f, i) => {
      const hip = this.hip.copy(rig.legs[i].position).applyEuler(body.rotation).add(body.position), dx = f.x - b.x, dz = f.z - b.z
      const fx = dx * c - dz * s - hip.x, fz = dx * s + dz * c - hip.z, turn = f.yaw - b.yaw, fc = Math.cos(turn), fs = Math.sin(turn)
      const free = f.planted ? 0 : Math.sin(Math.PI * f.s) * L
      const over = hipCeiling(f.y - b.y, fz * fc + fx * fs, fx * fc - fz * fs, this.leg) - hip.y + free, d = 0.008
      room = (room + over - Math.sqrt((room - over) ** 2 + d * d)) / 2
    })
    this.sink = ease(this.sink, clamp(room, -L * 0.2, 0), 40, dt)
    body.position.y += this.sink

    body.updateMatrix()
    this.back.copy(body.matrix).invert()
    walker.feet.forEach((f, i) => {
      const n = Math.sin(f.yaw), k = Math.cos(f.yaw), turn = f.yaw - b.yaw, dx = f.x - b.x, dz = f.z - b.z
      const rise = clamp((ground(f.x + n * 0.12, f.z + k * 0.12) - ground(f.x - n * 0.09, f.z - k * 0.09)) / 0.21, -0.4, 0.4)
      const at = this.at.set(dx * c - dz * s, f.y + f.lift - b.y, dx * s + dz * c).applyMatrix4(this.back).sub(rig.legs[i].position)
      const sole = at.toArray() as V3, pitch = on(i ? 'heelR' : 'heelL', f.pitch), side = i ? 1 : -1
      const solve = (out: number) => solveLeg({ at: sole, along: this.along.set(Math.sin(turn + side * out), rise, Math.cos(turn + side * out)).normalize().transformDirection(this.back).toArray() as V3, pitch, roll: f.roll }, this.leg)
      const apart = (p: ReturnType<typeof solveLeg>) => side * (rig.legs[i].position.x + 2 * this.leg.thigh * (p.hip[2] * p.hip[3] - p.hip[0] * p.hip[1])) - KNEES.gap
      let pose = solve(0)
      if (apart(pose) < 0) {
        let least = 0, most = KNEES.turn
        for (let n = 0; n < 6; n++) { const m = (least + most) / 2; pose = solve(m); if (apart(pose) < 0) least = m; else most = m }
      }
      rig.legs[i].quaternion.set(...pose.hip)
      rig.shins[i].rotation.x = pose.knee
      rig.feet[i].rotation.x = pose.ankle
    })

    g.arms.forEach((a, i) => {
      const side = i ? 'R' : 'L', out = on(`arm${side}z`, 0.12 + st.run * 0.18 + breath * 0.012 * rest)
      rig.arms[i].rotation.set(on(`arm${side}x`, a.swing - lean * 0.5 - push * 0.004), (i ? -1 : 1) * on(`arm${side}y`, st.run * 0.3), (i ? 1 : -1) * out)
      rig.arms[i].position.y = this.arms[i] + breath * 0.004 * rest
      rig.elbows[i].rotation.x = -on(`elbow${side}`, a.elbow)
    })
    this.wield(dt, doing)

    this.glance.until -= dt
    if (this.glance.until < 0) this.glance = { x: (this.random() - 0.5) * 0.2, y: (this.random() - 0.5) * 1.1, until: 1.6 + this.random() * 3 }
    let nod = this.glance.x * rest, look = this.glance.y * rest * (this.calm ? 0.5 : 1)
    if (this.interest) {
      const p = this.interest, dx = p.x - b.x, dz = p.z - b.z, away = Math.hypot(dx, dz), a = wrap(Math.atan2(dx, dz) - b.yaw)
      const notice = (1 - smooth(1.5, 2.3, Math.abs(a))) * lerp(0.4, 0.85, rest)
      look = lerp(look, clamp(a, -1, 1), notice)
      nod = lerp(nod, clamp(Math.atan2(b.y + this.headY - (p.y ?? ground(p.x, p.z) + 0.5), Math.max(away, 0.3)), -0.4, 0.55), notice)
    }
    rig.head.rotation.set(on('headX', this.nod.update(nod, dt) - body.rotation.x * 0.65), on('headY', this.look.update(look, dt) + peek - g.pelvis.twist * 0.8), on('headZ', -body.rotation.z * 0.6))
    for (const e of rig.eyes) e.scale.y = time % 3.7 < 0.12 ? 0.1 : 1
    rig.settle(dt)
    rig.flow.value = clamp(this.flow.update(clamp(walker.pace / 2.5) * lerp(0.55, 1, st.run) * (rig.carried.visible ? 0.35 : 1), dt) + (this.hang.update(g.pelvis.bob, dt) - g.pelvis.bob) * st.run * 3, 0, 1.2)
    rig.scarf.rotation.x = 0.44 + rig.flow.value * 0.3 + Math.sin(time * 5) * 0.1 * (0.3 + st.walk * 0.7) + Math.max(0, body.rotation.x) * 0.25
    rig.scarf.rotation.z = this.tail.update(clamp(turning * 0.12, -0.7, 0.7) + g.pelvis.sway * 4, dt)
    return walker.moving && walker.landed.length > 0
  }

  private wield(dt: number, doing: MoveName | null) {
    const { rig, actions } = this, [arm, elbow] = [rig.arms[1], rig.elbows[1]]
    const ready = doing === 'chop' || (!doing && this.ready > 0 && this.speed < 3 && !rig.carried.visible)
    this.ready = doing === 'chop' ? 2.5 : ready ? this.ready - dt : 0
    this.drawn = doing === 'water' ? 0 : clamp(this.drawn + (ready ? dt / 0.1 : -dt / 0.25))
    const k = smooth(0, 1, this.drawn), angle = actions.mix('axe', 1.35), at = this.at
    this.turn.setFromEuler(this.euler.set(angle, 0, 0)).multiply(this.spin.setFromAxisAngle(UP, actions.mix('edge', 0)))
    arm.updateMatrix()
    elbow.updateMatrix()
    at.set(HAND.x, HAND.y + Math.cos(angle) * 0.12, HAND.z + Math.sin(angle) * 0.12).applyMatrix4(elbow.matrix).applyMatrix4(arm.matrix)
    this.turn.premultiply(elbow.quaternion).premultiply(arm.quaternion)
    rig.axe.position.lerpVectors(BELT, at, k)
    rig.axe.quaternion.slerpQuaternions(HUNG, this.turn, k)
    const both = clamp(actions.mix('grip', 0)) * k
    if (both > 0.01) this.reach(0, at.set(0, -0.26, 0).applyQuaternion(rig.axe.quaternion).add(rig.axe.position), both)
  }
  private reach(i: number, to: THREE.Vector3, weight: number) {
    const arm = this.rig.arms[i], elbow = this.rig.elbows[i], hand = this.along
    to.sub(arm.position)
    const far = to.length(), bend = (e: number) => hand.set(i ? HAND.x : -HAND.x, HAND.y, HAND.z).applyAxisAngle(SIDE, -e).add(elbow.position)
    let a = 0.05, b = 2.4
    for (let n = 0; n < 12; n++) { const m = (a + b) / 2; if (bend(m).length() > far) a = m; else b = m }
    this.turn.setFromUnitVectors(bend(a).normalize(), to.normalize())
    arm.quaternion.slerp(this.turn, weight)
    elbow.rotation.x = lerp(elbow.rotation.x, -a, weight)
  }

  private wait(dt: number) {
    this.still = this.actions.current ? 0 : this.still + dt
    if (this.still < this.nextIdle) return
    const list = this.calm ? IDLES.filter((i) => i.calm) : IDLES
    this.actions.play('idle', list[this.idle++ % list.length])
    this.nextIdle = 3 + this.random() * 4
  }
}
