import { clamp, lerp, smooth } from './ease.ts'
import { solveLeg } from './leg.ts'
import type { Leg } from './leg.ts'

/** How a body of this leg length moves at this speed. Sizes scale with the legs, so a mouse and a giant both look right. */
export function stride(speed: number, leg: Leg) {
  const L = leg.thigh + leg.shin, pace = speed / Math.sqrt(9.81 * L), run = smooth(1.15, 1.9, pace)
  const length = L * (1 + 1.4 * Math.min(pace, 3) + run * 0.8)
  return {
    /** Metres covered by one full cycle, a step with each foot */ length,
    /** The share of the cycle a foot spends on the ground; below a half there is a moment of flight. No longer than a leg can reach */
    ground: Math.min(lerp(lerp(0.62, 0.54, clamp(pace)), 0.3, run), (L * lerp(1.22, 1.08, run) * (leg.ankle ? 0.93 : 1)) / length),
    /** 0 walking, 1 running */ run,
    /** 0 standing, 1 at a full walk */ walk: clamp(pace),
  }
}

/** `swing` is negative forwards, as a turn about the axis pointing out of the left side. Lengths are metres, angles radians. */
export type Gait = {
  legs: { grounded: boolean; forward: number; lift: number; hip: number; knee: number; ankle: number }[]
  pelvis: { bob: number; sway: number; twist: number; roll: number; lean: number }
  arms: { swing: number; elbow: number }[]
}

/** How the foot travels while it is off the ground, `s` from 0 to 1. */
export const swingPath = (s: number, run: number, leg: Leg) => ({
  /** running, the foot reaches past its mark and comes back to meet the ground */
  ahead: s * s * (3 - 2 * s) + Math.sin(Math.PI * smooth(0.45, 1, s)) * 0.14 * run,
  lift: Math.sin(Math.PI * Math.pow(s, lerp(0.9, 0.8, run))) * (leg.thigh + leg.shin) * lerp(0.075, 0.32, run),
  /** the toes trail as the foot leaves and lift before the heel lands */
  pitch: lerp(0.75, -0.245 * (1 - run), smooth(0.2 * run, 0.8, s)) + Math.sin(Math.PI * clamp(s / 0.6)) * 0.45 * run,
})
/** The foot against the ground while it carries weight, `s` from 0 to 1. Only used by feet with ankles. */
export const groundPitch = (s: number, run: number) => (smooth(0, 0.2, s) - 1) * 0.245 * (1 - run) + smooth(0.6, 1, s) * 0.75

/** The sway of the body at this point of the cycle. `load` from 0 to 1 is for something heavy on the back. */
export function bodyMotion(phase: number, speed: number, leg: Leg, load = 0): Pick<Gait, 'pelvis' | 'arms'> {
  const { ground, run, walk } = stride(speed, leg), L = leg.thigh + leg.shin, turn = Math.PI * 2
  const over = Math.cos((phase - ground / 2) * turn), twice = Math.cos((phase - ground / 2) * turn * 2)
  return {
    pelvis: {
      // walking vaults over a stiff leg; running sinks into it and springs off
      bob: L * (walk * lerp(-0.06 - load * 0.022, -0.075, run) + twice * walk * lerp(0.034, -0.075, run)),
      sway: -over * L * walk * lerp(0.042 + load * 0.02, 0.012, run),
      twist: Math.cos(phase * turn) * walk * lerp(0.09, 0.16, run),
      roll: over * walk * lerp(0.035 + load * 0.02, 0.02, run),
      lean: walk * lerp(0.05, 0.27, run) + load * lerp(0.06, 0.14, walk),
    },
    arms: [0, 0.5].map((o) => {
      const s = Math.cos((phase + o - 0.05) * turn)
      return { swing: s * walk * lerp(0.42, 0.85, run) * (1 - load * 0.45) + run * 0.05, elbow: lerp(0.12 + walk * 0.16, 1.4, run) + Math.max(0, -s) * 0.3 * walk }
    }),
  }
}

/**
 * A complete pose on level ground. `phase` counts cycles: at 0 the first foot lands, at 0.5 the second.
 * Advance it by `speed * dt / stride(speed, leg).length` and the feet will not slide.
 */
export function gait(phase: number, speed: number, leg: Leg, load = 0): Gait {
  const st = stride(speed, leg), L = leg.thigh + leg.shin, body = bodyMotion(phase, speed, leg, load)
  const reach = st.length * st.ground, front = reach / 2 + stance(leg, st.run)
  return {
    ...body,
    legs: [0, 0.5].map((o) => {
      const p = (((phase + o) % 1) + 1) % 1, grounded = p < st.ground, s = grounded ? p / st.ground : (p - st.ground) / (1 - st.ground)
      const air = swingPath(s, st.run, leg)
      const lift = grounded ? 0 : air.lift * st.walk, forward = grounded ? front - reach * s : front - reach + reach * air.ahead
      const r = solveLeg({ at: [0, lift - L * 0.995 - body.pelvis.bob, forward], along: [0, 0, 1], pitch: (grounded ? groundPitch(s, st.run) : air.pitch) * st.walk, roll: grounded ? 1 : 1 - Math.sin(Math.PI * s) * 0.55 }, leg)
      return { grounded, forward, lift, hip: 2 * Math.atan2(r.hip[0], r.hip[3]), knee: r.knee, ankle: r.ankle }
    }),
  }
}
/** Toes reach further back than the heel reaches forward, so the middle of a step lies a little behind the hip. */
export const stance = (leg: Leg, run = 0) => (leg.heel - leg.toe) / 2 - (leg.thigh + leg.shin) * (0.055 * run + (leg.ankle ? 0.075 : 0))
