import { clamp, ease, lerp, smooth, wrap } from './ease.ts'
import { bodyMotion, groundPitch, stance, stride, styled, swingPath } from './gait.ts'
import type { Leg } from './leg.ts'

export type Foot = {
  x: number; y: number; z: number
  yaw: number; planted: boolean; lift: number
  pitch: number; roll: number
  s: number
  rest: number
}
type Trip = { x: number; z: number; yaw: number; from: number; quick: boolean; high: number }
export type Where = { x: number; z: number; yaw: number }

export const STEPS = {
  gap: 0.3,
  wide: 0.7,
  skew: 0.55,
  restep: 1.15,
  short: 0.3,
  reach: 0.62,
  calm: 1.5,
  sharp: 6,
  low: 0.3,
}
export type Steps = typeof STEPS

export class Walker {
  phase = 0
  speed = 0
  pace = 0
  moving = false
  feet: [Foot, Foot]
  landed: number[] = []
  private trips: [Trip, Trip]
  private last?: Where
  private turning = 0
  private leg: Leg
  private width: number
  private steps: Steps
  private bend = 0
  private ground: (x: number, z: number) => number

  constructor(leg: Leg, width: number, ground: (x: number, z: number) => number, steps: Partial<Steps> = {}) {
    this.steps = { ...STEPS, ...steps }
    this.leg = leg; this.width = width; this.ground = ground
    const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, planted: true, lift: 0, pitch: 0, roll: 1, s: 0.4, rest: 0 }), trip = (): Trip => ({ x: 0, z: 0, yaw: 0, from: 0.5, quick: false, high: 1 })
    this.feet = [foot(), foot()]
    this.trips = [trip(), trip()]
  }

  private home(i: number, b: Where) {
    const s = i ? 1 : -1, w = this.width * 1.12 * s, f = this.feet[i].rest + this.leg.thigh * 0.16, c = Math.cos(b.yaw), n = Math.sin(b.yaw)
    return { x: b.x + w * c + f * n, z: b.z - w * n + f * c, yaw: b.yaw + s * 0.14 }
  }
  place(b: Where) {
    this.last = { ...b }
    this.speed = this.turning = this.pace = 0
    this.moving = false
    this.feet.forEach((f, i) => Object.assign(f, this.home(i, b), { planted: true, lift: 0, pitch: 0, roll: 1, s: 0.4 }, { y: this.ground(b.x, b.z) }))
    for (const f of this.feet) f.y = this.ground(f.x, f.z)
  }

  update(dt: number, b: Where) {
    this.landed = []
    if (dt <= 0) return
    const L = this.leg.thigh + this.leg.shin
    if (!this.last || Math.hypot(b.x - this.last.x, b.z - this.last.z) > L * 1.5 + dt * 12 * L) this.place(b)
    const from = this.last!, n = Math.ceil(dt * 120 - 0.01), bend = wrap(b.yaw - from.yaw)
    for (let i = 1; i <= n; i++) this.moment(dt / n, { x: lerp(from.x, b.x, i / n), z: lerp(from.z, b.z, i / n), yaw: from.yaw + (bend * i) / n })
  }
  private moment(dt: number, b: Where) {
    const L = this.leg.thigh + this.leg.shin
    const was = this.last!, dx = b.x - was.x, dz = b.z - was.z, went = Math.hypot(dx, dz)
    this.last = { ...b }
    this.speed = ease(this.speed, went / dt, 40, dt)
    this.turning = ease(this.turning, wrap(b.yaw - was.yaw) / dt, 20, dt)
    this.bend = smooth(this.steps.calm, this.steps.sharp, Math.abs(this.turning))
    const pace = Math.sqrt(9.81 * L), st = stride(this.speed, this.leg), start = !this.moving
    this.moving = this.speed > pace * (this.moving ? 0.13 : 0.17)
    this.pace = ease(this.pace, this.moving ? this.speed : 0, 9, dt)
    let gone = 0
    if (this.moving) {
      if (start) {
        const back = this.feet.map((f) => (f.planted ? (f.x - b.x) * Math.sin(b.yaw) + (f.z - b.z) * Math.cos(b.yaw) : 9))
        this.phase = st.ground / 2 + (back[0] < back[1] - 0.02 ? 0.5 : 0)
      }
      gone = went / st.length
      this.phase += gone
    }
    for (const i of [0, 1]) {
      const f = this.feet[i], t = this.trips[i], other = this.feet[1 - i], at = (((this.phase + i * 0.5) % 1) + 1) % 1
      const home = this.home(i, b)
      if (f.planted) {
        const off = Math.hypot(f.x - b.x, f.z - b.z), skew = Math.abs(wrap(f.yaw - home.yaw))
        let go = false, quick = false
        if (this.moving) {
          go = at >= st.ground && at < 0.97
          if (!go && (skew > this.steps.restep || off > L * 0.8) && other.planted) go = quick = true
          if (!go && (this.across(i, f, b) > 0 || (skew > this.steps.restep && this.bend > 0))) go = quick = true
        } else if (other.planted) go = quick = Math.hypot(f.x - home.x, f.z - home.z) > L * 0.13 || skew > 0.5
        if (go) {
          const behind = -(f.x - b.x) * Math.sin(b.yaw) - (f.z - b.z) * Math.cos(b.yaw), usual = (st.length * st.ground) / 2 - stance(this.leg, st.run)
          const high = this.moving ? lerp(this.steps.low, 1, clamp(behind / (usual * 0.7))) : 1
          Object.assign(t, { x: f.x, z: f.z, yaw: f.yaw, from: Math.max(at, 0.01), quick, high })
          f.planted = false
          f.s = 0
        } else if (this.moving) f.s = clamp(at / st.ground)
        else f.s = ease(f.s, 0.4, 12, dt)
      }
      if (!f.planted) {
        const own = dt / (0.3 * Math.sqrt(L / 0.62) * (this.moving ? 0.6 : 0.8))
        f.s += this.moving && !t.quick ? gone / (1 - t.from) : own
        const left = 1 - Math.min(1, f.s)
        let to = home
        if (this.moving) {
          const time = t.quick ? left * 0.18 : (left * (1 - t.from) * st.length) / Math.max(this.speed, 0.1)
          const yaw = b.yaw + clamp(this.turning * time * 0.5, -0.6, 0.6), n = Math.sin(yaw), c = Math.cos(yaw)
          const way = went > 1e-6 ? this.speed / went : 0, ahead = ((st.length * st.ground) / 2 + stance(this.leg, st.run)) * (t.quick ? this.steps.short : lerp(1, this.steps.short, this.bend)), w = this.width * styled('track', st.run) * (i ? 1 : -1)
          to = { x: b.x + dx * way * time + n * ahead + c * w, z: b.z + dz * way * time + c * ahead - n * w, yaw: yaw + (i ? 0.07 : -0.07) }
        }
        if (f.s >= 1) {
          f.x = to.x; f.z = to.z; f.yaw = to.yaw
          f.planted = true
          f.s = f.lift = 0
          this.landed.push(i)
        } else {
          const p = swingPath(f.s, this.moving ? st.run : 0, this.leg)
          const a = this.moving && !t.quick ? lerp(f.s, p.ahead, lerp(st.ground, 1, styled('swing', st.run))) : p.ahead
          f.x = lerp(t.x, to.x, a)
          f.z = lerp(t.z, to.z, a)
          f.yaw = t.yaw + wrap(to.yaw - t.yaw) * smooth(0, 0.85, f.s)
          f.lift = p.lift * t.high * (this.moving ? clamp(0.35 + st.walk) : 0.7)
          f.pitch = p.pitch * lerp(t.high, 1, smooth(0.6, 1, f.s)) * (this.moving ? st.walk : 0.3)
          f.roll = 1 - Math.sin(Math.PI * f.s) * 0.55
        }
      }
      if (f.planted) {
        f.roll = 1
        f.pitch = this.moving ? groundPitch(f.s, st.run) * st.walk : ease(f.pitch, 0, 16, dt)
      }
      if (this.moving && !f.planted) this.uncross(i, f, t, b)
      f.y = this.ground(f.x, f.z)
    }
  }
  private across(i: number, f: Foot, b: Where) {
    return this.width * lerp(this.steps.gap, this.steps.wide, this.bend) - ((f.x - b.x) * Math.cos(b.yaw) - (f.z - b.z) * Math.sin(b.yaw)) * (i ? 1 : -1)
  }
  private uncross(i: number, f: Foot, t: Trip, b: Where) {
    const s = i ? 1 : -1, x = Math.cos(b.yaw) * s, z = -Math.sin(b.yaw) * s, short = this.across(i, f, b)
    if (short > 0) {
      f.x += x * short; f.z += z * short
      t.x += x * short; t.z += z * short
    }
    const dx = f.x - b.x, dz = f.z - b.z, far = Math.hypot(dx, dz), most = (this.leg.thigh + this.leg.shin) * lerp(1.6, this.steps.reach, this.bend)
    if (far > most) {
      const k = most / far - 1
      f.x += dx * k; f.z += dz * k
      t.x += dx * k; t.z += dz * k
    }
    const skew = wrap(f.yaw - b.yaw), over = skew - clamp(skew, -this.steps.skew, this.steps.skew)
    f.yaw -= over
    t.yaw -= over
  }
  body(load = 0) { return bodyMotion(this.phase, this.pace, this.leg, load) }
}
