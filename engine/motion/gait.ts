import { clamp, lerp, smooth } from './ease.ts'
import { solveLeg } from './leg.ts'
import type { Leg } from './leg.ts'

export type Style = Record<'reach' | 'back' | 'swing' | 'lift' | 'peak' | 'track' | 'tuck' | 'sink' | 'bounce' | 'low' | 'sway' | 'twist' | 'roll' | 'lean' | 'loaded' | 'arm' | 'armBack' | 'elbow' | 'curl' | 'late', number>
export const WALK: Style = { reach: 1.22, back: 0, swing: 0.2, lift: 0.075, peak: 0.9, track: 0.75, tuck: 0, sink: 0.06, bounce: 0.034, low: 0.5, sway: 0.042, twist: 0.09, roll: 0.035, lean: 0.05, loaded: 0.14, arm: 0.42, armBack: 0, elbow: 0.28, curl: 0.3, late: 0 }
export const RUN: Style = { reach: 0.88, back: 0.065, swing: 0.3, lift: 0.29, peak: 0.95, track: 0.55, tuck: 0.4, sink: 0.034, bounce: -0.05, low: 0.32, sway: 0.02, twist: -0.13, roll: 0.035, lean: 0.11, loaded: 0.1, arm: 0.68, armBack: 0.3, elbow: 1.1, curl: 0.42, late: 0.07 }
export const styled = (key: keyof Style, run: number) => lerp(WALK[key], RUN[key], run)

export function stride(speed: number, leg: Leg) {
  const L = leg.thigh + leg.shin, pace = speed / Math.sqrt(9.81 * L), run = smooth(1.15, 1.9, pace)
  const length = L * (1 + 1.4 * Math.min(pace, 3))
  return {
    length,
    ground: Math.min(lerp(lerp(0.62, 0.54, clamp(pace)), 0.3, run), (L * styled('reach', run) * (leg.ankle ? 0.93 : 1)) / length),
    run,
    walk: clamp(pace),
  }
}

export type Gait = {
  legs: { grounded: boolean; forward: number; lift: number; hip: number; knee: number; ankle: number }[]
  pelvis: { bob: number; sway: number; twist: number; roll: number; lean: number }
  arms: { swing: number; elbow: number }[]
}

export const swingPath = (s: number, run: number, leg: Leg) => ({
  ahead: s * s * (3 - 2 * s),
  lift: Math.sin(Math.PI * Math.pow(s, styled('peak', run))) * (leg.thigh + leg.shin) * styled('lift', run),
  pitch: lerp(0.75, -0.245 * (1 - run), smooth(0.2 * run, 0.8, s)) + Math.sin(Math.PI * clamp(s / 0.6)) * styled('tuck', run),
})
export const groundPitch = (s: number, run: number) => (smooth(0, 0.2, s) - 1) * 0.245 * (1 - run) + smooth(0.6, 1, s) * 0.75

export function bodyMotion(phase: number, speed: number, leg: Leg, load = 0): Pick<Gait, 'pelvis' | 'arms'> {
  const { ground, run, walk } = stride(speed, leg), L = leg.thigh + leg.shin, turn = Math.PI * 2
  const over = Math.cos((phase - ground / 2) * turn), twice = Math.cos((phase - ground * styled('low', run)) * turn * 2)
  const of = (key: keyof Style) => styled(key, run)
  return {
    pelvis: {
      bob: L * walk * (twice * of('bounce') - of('sink') - load * lerp(0.022, 0, run)),
      sway: -over * L * walk * (of('sway') + load * lerp(0.02, 0, run)),
      twist: Math.cos(phase * turn) * walk * of('twist'),
      roll: over * walk * (of('roll') + load * lerp(0.02, 0, run)),
      lean: walk * of('lean') + load * lerp(0.06, of('loaded'), walk),
    },
    arms: [0, 0.5].map((o) => {
      const at = phase + o - 0.05, bend = Math.max(0, -Math.cos((at - of('late')) * turn))
      return { swing: Math.cos(at * turn) * walk * of('arm') * (1 - load * 0.45) + of('armBack'), elbow: lerp(0.12 + walk * 0.16, of('elbow'), run) + bend * of('curl') * walk }
    }),
  }
}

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
export const stance = (leg: Leg, run = 0) => (leg.heel - leg.toe) / 2 - (leg.thigh + leg.shin) * (styled('back', run) + (leg.ankle ? 0.075 : 0))
