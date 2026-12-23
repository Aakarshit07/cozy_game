import * as THREE from 'three'
import { KNIT, LEATHER, LINEN, SOLE, TWILL, ball, cord, loft, mix, rib, type Bolt, type Ring, type Shape } from '../cloth'
import type { Make } from '../clothes'

const DARK = '#46352a'
const crease: Shape = (p, a, t) => { const w = 1 + Math.sin(a * 6 + t * 9) * 0.03; p.x *= w; p.z *= w }
const both = (f: (i: number) => void) => [0, 1].forEach(f)
/** The seat, which also closes the tops of the thighs in a deep bend. */
const seat = (body: Bolt, c: string, k = 1) => body.add(loft([[0.8, 0.135, 0.108], [0.7, 0.16, 0.132], [0.62, 0.166, 0.13], [0.565, 0.135, 0.105], [0.54, 0.04, 0.03]].map(([y, x, z]): Ring => [y, x * k, z * k]), undefined, 36), c, TWILL)
/** Rounded ends that overlap at each joint, so no bend opens a gap. */
const hip = (r: number): Ring[] => [[0.02 + r * 0.7, 0.004, 0.004], [0.02 + r * 0.58, r * 0.5, r * 0.52], [0.02 + r * 0.25, r * 0.92, r * 0.94]]
const knee = (r: number): Ring[] => [[r, 0.004, 0.004], [r * 0.86, r * 0.52, r * 0.54], [r * 0.45, r * 0.88, r * 0.92]]

// ── legs ────────────────────────────────────────────────────────
export const trousers: Make = ({ body, legs, shins }, { dyes: [c], covered }) => {
  seat(body, c)
  both((i) => {
    legs[i].add(loft([...hip(0.088), [0.0, 0.088, 0.09], [-0.15, 0.081, 0.085], [-0.27, 0.073, 0.077], [-0.315, 0.06, 0.064], [-0.335, 0.02, 0.02]], crease, 20), c, TWILL)
    if (covered('calf')) { shins[i].add(loft([...knee(0.068), [0.0, 0.068, 0.07], [-0.05, 0.071, 0.075], [-0.09, 0.074, 0.078], [-0.13, 0.06, 0.064]], crease, 20), c, TWILL); return }
    const tucked = covered('ankle')
    shins[i].add(loft([...knee(0.068), [0.0, 0.068, 0.07], [-0.05, 0.071, 0.075], [-0.14, tucked ? 0.064 : 0.071, tucked ? 0.068 : 0.076], [-0.2, tucked ? 0.05 : 0.07, tucked ? 0.054 : 0.076, 0.002]], crease, 24), c, TWILL)
    if (!tucked) shins[i].add(loft([[-0.165, 0.069, 0.075, 0.002], [-0.17, 0.078, 0.084, 0.002], [-0.206, 0.077, 0.083, 0.003], [-0.212, 0.068, 0.074, 0.003]], undefined, 24, 2), mix(c, '#ffffff', 0.12), TWILL)
  })
}
export const breeches: Make = ({ body, legs, shins }, { dyes: [c, socks], covered }) => { // full, and gathered below the knee over ribbed socks
  seat(body, c)
  const full: Shape = (p, a, t) => { const w = 1 + Math.sin(a * 8 + t * 2) * 0.045 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.8); p.x *= w; p.z *= w }
  both((i) => {
    const out = (i ? 1 : -1) * 0.008
    legs[i].add(loft([...hip(0.088), [0.0, 0.09, 0.094], [-0.08, 0.096, 0.104], [-0.18, 0.098, 0.106], [-0.27, 0.086, 0.09], [-0.32, 0.06, 0.064], [-0.335, 0.02, 0.02]], full, 48), c, TWILL, [out, 0, 0])
    shins[i].add(loft([...knee(0.084), [0.0, 0.085, 0.09], [-0.025, 0.089, 0.094], [-0.06, 0.078, 0.082], [-0.072, 0.064, 0.068]], full, 48), c, TWILL, [out, 0, 0])
    if (covered('calf')) return
    shins[i].add(loft([[-0.064, 0.066, 0.07], [-0.07, 0.07, 0.074], [-0.086, 0.068, 0.072]], undefined, 24, 2), mix(c, '#000000', 0.25), TWILL)
    shins[i].add(loft([[-0.075, 0.058, 0.062], [-0.13, 0.061, 0.067, -0.003], [-0.2, 0.05, 0.055], [-0.26, 0.046, 0.052, 0.004]], rib(12, 0.022), 48), socks, KNIT)
  })
}
export const skirt: Make = ({ body, legs, shins }, { dyes: [c, stockings], covered }) => {
  // deep gathers, and a stripe above the hem
  const rings: Ring[] = covered('hips') // slimmer where a tunic hangs over it
    ? [[0.82, 0.13, 0.102], [0.78, 0.135, 0.106], [0.66, 0.158, 0.13], [0.5, 0.194, 0.166], [0.36, 0.246, 0.226]]
    : [[0.82, 0.14, 0.112], [0.78, 0.147, 0.12], [0.68, 0.16, 0.132], [0.55, 0.206, 0.186], [0.36, 0.254, 0.236]]
  body.add(loft(rings, (p, a, t) => {
    const w = 1 + t * (Math.sin(a * 13) * 0.045 + Math.sin(a * 5 + 1) * 0.025)
    p.x *= w
    p.z *= w
  }, 78, 5), (_, t) => (t > 0.86 && t < 0.92 ? stockings : c), { ...LINEN, move: 'skirt', sway: (p) => 1 - THREE.MathUtils.smoothstep(p.y, 0.56, 0.72) })
  seat(body, stockings, 0.86)
  both((i) => {
    legs[i].add(loft([...hip(0.074), [0.0, 0.074, 0.076], [-0.15, 0.067, 0.071], [-0.27, 0.06, 0.063], [-0.31, 0.05, 0.053], [-0.33, 0.02, 0.02]], undefined, 20), stockings, KNIT)
    shins[i].add(loft([...knee(0.056), [0.0, 0.056, 0.059], [-0.08, 0.058, 0.064, -0.003], ...(covered('calf') ? [] : [[-0.18, 0.047, 0.052], [-0.26, 0.044, 0.05, 0.004]] as Ring[])], rib(12, 0.012), 48), stockings, KNIT)
  })
}

// ── feet ────────────────────────────────────────────────────────
/** A stitched welt and a leather sole that follow the outline of the shoe, a little narrower at the heel. */
const sole = (foot: Bolt, c: string) => {
  const last: Shape = (p) => { p.x *= 1 - 0.16 * THREE.MathUtils.smoothstep(p.z, 0.05, -0.06) }
  foot.add(loft([[-0.302, 0.064, 0.112, 0.046], [-0.306, 0.071, 0.121, 0.046], [-0.316, 0.072, 0.122, 0.046], [-0.32, 0.067, 0.116, 0.046]], last, 32, 2), mix(DARK, c, 0.55), SOLE)
  foot.add(loft([[-0.316, 0.067, 0.117, 0.046], [-0.33, 0.067, 0.117, 0.046], [-0.338, 0.06, 0.108, 0.046], [-0.338, 0.002, 0.002, 0.046]], last, 32, 2), mix(DARK, c, 0.2), SOLE)
}
/** The top of a foot, rounded to turn inside the shaft. */
const ANKLE: Ring[] = [[-0.186, 0.004, 0.004], [-0.194, 0.034, 0.036], [-0.212, 0.056, 0.062, 0.003]]
export const boots: Make = ({ shins, feet }, { dyes: [c] }) => both((i) => {
  shins[i].add(loft([[-0.07, 0.074, 0.078], [-0.09, 0.081, 0.085], [-0.12, 0.07, 0.074], [-0.21, 0.062, 0.071, 0.005], [-0.245, 0.06, 0.066, 0.002], [-0.28, 0.044, 0.05], [-0.296, 0.004, 0.004]], undefined, 24), c, LEATHER)
  feet[i].add(loft([...ANKLE, [-0.235, 0.062, 0.074, 0.008], [-0.27, 0.066, 0.095, 0.03], [-0.32, 0.068, 0.115, 0.045]], undefined, 24), c, LEATHER)
  feet[i].add(ball(0.066, 1, 0.62, 1.15), c, LEATHER, [0, -0.285, 0.09])
  sole(feet[i], c)
})
export const laced: Make = ({ shins, feet }, { dyes: [c, socks] }) => both((i) => {
  const s = feet[i]
  shins[i].add(loft([[-0.185, 0.061, 0.066, 0.002], [-0.2, 0.066, 0.071, 0.003], [-0.24, 0.061, 0.068, 0.003], [-0.28, 0.044, 0.05], [-0.296, 0.004, 0.004]], undefined, 28), c, LEATHER)
  s.add(loft([...ANKLE, [-0.235, 0.061, 0.074, 0.01], [-0.272, 0.065, 0.095, 0.03], [-0.32, 0.068, 0.115, 0.045]], undefined, 28), c, LEATHER)
  s.add(ball(0.065, 1, 0.64, 1.15), mix(c, '#000000', 0.12), LEATHER, [0, -0.286, 0.092])
  for (const [y, z] of [[-0.205, 0.075], [-0.225, 0.082], [-0.244, 0.096]]) s.add(cord([[-0.03, y, z - 0.012], [0, y - 0.004, z + 0.004], [0.03, y, z - 0.012]], 0.0042), '#d8c9a4', KNIT)
  // a thick sock folded over the top
  shins[i].add(loft([[-0.13, 0.057, 0.061], [-0.135, 0.068, 0.073, 0.001], [-0.165, 0.072, 0.077, 0.002], [-0.195, 0.072, 0.077, 0.003], [-0.203, 0.064, 0.069, 0.003]], rib(14, 0.025), 56, 3), socks, KNIT)
  sole(s, c)
})
export const clogs: Make = ({ shins, feet }, { dyes: [c, socks] }) => both((i) => {
  const s = feet[i], turned: Shape = (p) => { const toe = Math.max(0, p.z - 0.1); p.y += toe * 0.5; p.x *= 1 - toe * 1.6 }
  shins[i].add(loft([[-0.13, 0.03, 0.03], [-0.19, 0.046, 0.05], [-0.245, 0.048, 0.054, 0.003], [-0.275, 0.034, 0.04], [-0.288, 0.004, 0.004]], rib(12, 0.02), 48, 3), socks, KNIT)
  s.add(loft([[-0.192, 0.004, 0.004], [-0.2, 0.03, 0.03], [-0.22, 0.045, 0.05, 0.002], [-0.25, 0.049, 0.058, 0.008], [-0.285, 0.052, 0.08, 0.02]], undefined, 24, 3), socks, KNIT)
  // carved from one block, open at the instep, with a turned-up toe
  s.add(loft([[-0.262, 0.05, 0.05, 0.004], [-0.252, 0.06, 0.064, 0.006], [-0.262, 0.067, 0.088, 0.024], [-0.29, 0.071, 0.118, 0.046], [-0.318, 0.068, 0.124, 0.05], [-0.322, 0.05, 0.1, 0.045]], (p, a, t) => { const front = Math.max(0, Math.cos(a)); if (t < 0.45) p.y -= front * 0.012; turned(p, a, t) }, 36), c, { fuzz: 0.12 })
  s.add(loft([[-0.312, 0.068, 0.12, 0.048], [-0.334, 0.066, 0.112, 0.042], [-0.338, 0.03, 0.06, 0.04]], turned, 30, 3), mix('#b08b5c', c, 0.15), SOLE)
})
