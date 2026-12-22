import { clamp } from './ease.ts'

export type V3 = [x: number, y: number, z: number]
/**
 * One leg, in metres. `shin` is from the knee to the sole, straight down. `heel` and `toe` are how far the sole reaches
 * behind the shin, and in front of it to the ball of the foot. Give `ankle` (height above the sole) only if the foot can turn on its own.
 */
export type Leg = { thigh: number; shin: number; heel: number; toe: number; ankle?: number }
/** Where the sole should be: `at` is the ground beneath the shin, `along` points to the toes, following the ground. Seen from the hip, y up and z forward. */
export type Sole = { at: V3; along: V3; /** Extra tilt of the foot, toes down; needs an ankle */ pitch?: number; /** 0 to 1: how much of the toes may carry weight */ roll?: number }
export type LegPose = {
  /** Turn of the thigh, as a quaternion [x, y, z, w] */ hip: [number, number, number, number]
  /** Fold of the knee, 0 is straight */ knee: number
  /** Turn of the foot against the shin; 0 without an ankle */ ankle: number
  /** How many metres the foot fell short of its target */ miss: number
}

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l] }

/** Two bones reaching for a point that is `y` up and `z` forward of the hip. Positive angles swing the leg backwards. */
export function twoBone(y: number, z: number, thigh: number, shin: number, least = 0) {
  const far = Math.hypot(y, z), most = Math.sqrt(thigh * thigh + shin * shin + 2 * thigh * shin * Math.cos(least))
  // the last few millimetres are given up gradually, or the knee would snap straight
  const soft = (thigh + shin) * 0.02, over = far - most + soft
  const d = Math.max(over > 0 ? most - soft * Math.exp(-over / soft) : far, Math.abs(thigh - shin) + 1e-4)
  const knee = Math.acos(clamp((d * d - thigh * thigh - shin * shin) / (2 * thigh * shin), -1, 1))
  const hip = Math.atan2(-z, -y) - Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee))
  return { hip, knee, miss: Math.max(0, far - d) }
}

const STRAIGHT = 0.05
/** Bends one leg so that its sole meets the ground. Without an ankle the sole rolls from heel to toe as the shin tips over it. */
export function solveLeg(sole: Sole, leg: Leg): LegPose {
  // the plane the leg bends in holds the hip, the foot and the direction of the toes
  const side = unit(cross(sole.along, sole.at)), up = unit([-side[0] * side[1], 1 - side[1] * side[1], -side[2] * side[1]]), ahead = cross(side, up)
  const gy = dot(sole.at, up), gz = dot(sole.at, ahead), ay = dot(sole.along, up), az = dot(sole.along, ahead)
  const slope = Math.atan2(-ay, az) // the turn of a foot lying flat
  let hip = 0, knee = 0, ankle = 0, miss = 0
  if (leg.ankle !== undefined) {
    const pitch = sole.pitch ?? 0, turn = slope + pitch, pivot = pitch > 0 ? leg.toe : pitch < 0 ? -leg.heel : 0
    // from the point that touches the ground back up to the ankle
    const c = Math.cos(turn), s = Math.sin(turn)
    const y = gy + ay * pivot + leg.ankle * c + pivot * s, z = gz + az * pivot + leg.ankle * s - pivot * c
    const r = twoBone(y, z, leg.thigh, leg.shin - leg.ankle, STRAIGHT)
    hip = r.hip; knee = r.knee; miss = r.miss
    ankle = turn - hip - knee
  } else {
    const toe = leg.toe * (sole.roll ?? 1)
    const reach = (p: number) => {
      const bend = Math.atan2(p, leg.shin), r = twoBone(gy + ay * p, gz + az * p, leg.thigh, Math.hypot(leg.shin, p), Math.max(0, STRAIGHT - bend))
      hip = r.hip; knee = r.knee + bend; miss = r.miss
      return clamp((hip + knee - slope) * leg.shin * 0.5, -leg.heel, toe) - p
    }
    let a = -leg.heel, b = toe
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (reach(m) > 0) a = m; else b = m }
    reach((a + b) / 2)
  }
  // the thigh's turn: first into the leg's plane, then the swing within it
  const m = [side, up, ahead], c = Math.cos(hip / 2), s = Math.sin(hip / 2), q = fromAxes(m[0], m[1], m[2])
  return { hip: [q[3] * s + q[0] * c, q[1] * c + q[2] * s, q[2] * c - q[1] * s, q[3] * c - q[0] * s], knee, ankle, miss }
}

function fromAxes(x: V3, y: V3, z: V3): [number, number, number, number] {
  const t = x[0] + y[1] + z[2]
  if (t > -0.5) {
    const w = Math.sqrt(1 + t) / 2, k = 1 / (4 * w)
    return [(y[2] - z[1]) * k, (z[0] - x[2]) * k, (x[1] - y[0]) * k, w]
  }
  // more than half way round: a leg turned backwards
  const w = Math.sqrt(Math.max(0, 1 - x[0] + y[1] - z[2])) / 2, k = 1 / (4 * w || 1)
  return [(x[1] + y[0]) * k, w, (y[2] + z[1]) * k, (z[0] - x[2]) * k]
}

/** The highest a hip can be while its foot still touches the ground. `flat` is the level distance forward to the foot, `aside` sideways. */
export function hipCeiling(ground: number, flat: number, aside: number, leg: Leg, slope = 0) {
  let best = -Infinity
  for (const p of [-leg.heel, 0, leg.toe * 0.5, leg.toe]) {
    const f = flat + p, long = p < 0 ? Math.hypot(leg.thigh + leg.shin, p) - 0.004 : leg.thigh + Math.hypot(leg.shin, p) - 0.002
    const r = long * long - f * f - aside * aside
    best = Math.max(best, ground + slope * p + Math.sqrt(Math.max(0, r)))
  }
  return best
}
