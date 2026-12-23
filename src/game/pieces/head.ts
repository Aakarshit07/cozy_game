import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLAT, HAIR, KNIT, LEATHER, LINEN, SKIN, ball, cord, lock, loft, mix, rib, skinned, type P3, type Ring, type Shape } from '../cloth'
import type { Make } from '../clothes'

const HEAD_Y = 1.44
/** The face itself. Cheeks, lips and brows take their colour from the skin and hair. */
export const face: Make = ({ head }, { skin, hair, covered }) => {
  const f = new THREE.SphereGeometry(0.158, 44, 30).scale(1, 1.08, 1), q = f.attributes.position
  for (let i = 0; i < q.count; i++) { // softer jaw and chin
    const y = q.getY(i), k = y < 0 ? 1 + y * 1.25 : 1
    q.setXYZ(i, q.getX(i) * k, y, q.getZ(i) * (y < 0 ? 1 + y * 0.6 : 1))
  }
  f.computeVertexNormals()
  const blush = (u: number, v: number) => { // warm cheeks that fade into the skin
    const a = u * Math.PI * 2, b = v * Math.PI, across = Math.abs(Math.cos(a) * Math.sin(b)) - 0.6, up = -Math.cos(b) + 0.24, front = Math.sin(a) > 0
    return front ? mix(skin, '#d4545a', Math.round(34 * Math.exp(-(across * across) / 0.026 - (up * up) / 0.013)) / 100) : skin
  }
  head.add(f, blush, SKIN)
  head.add(new THREE.CylinderGeometry(0.055, 0.065, 0.14, 14), skin, SKIN, [0, -0.17, -0.01])
  head.add(ball(0.015, 0.95, 0.9, 0.9), skin, SKIN, [0, -0.02, 0.155])
  head.add(new THREE.TorusGeometry(0.026, 0.0034, 6, 16, 2.1).rotateZ(-Math.PI / 2 - 1.05), mix(skin, '#5a1024', 0.6), FLAT, [0, -0.05, 0.1465], [0.12, 0, 0])
  for (const s of [-1, 1]) {
    head.add(ball(0.021, 1, 0.2, 0.3), hair, HAIR, [s * 0.058, 0.054, 0.144], [0, 0, -s * 0.02])
    if (!covered('ears')) head.add(ball(0.03, 0.42, 1, 0.72), skin, SKIN, [s * 0.152, -0.012, -0.004], [0.15, -s * 0.35, s * 0.12])
  }
}
export const eye = () => ball(0.0148, 1, 1.4, 0.5)

// ── hair ────────────────────────────────────────────────────────
/** A point on the scalp: `a` around from the front, `f` down from the crown, `r` out from the middle. */
const scalp = (a: number, f: number, r: number): P3 => [Math.sin(a) * Math.sin(f) * r, Math.cos(f) * r * 1.05 + 0.004, Math.cos(a) * Math.sin(f) * r * 0.98 - 0.012]
/** Combed hair lying close to the head, ending at the hairline `edge(a)`. */
const combed = (edge: (a: number) => number, r: number, groove: (a: number, t: number) => number) =>
  skinned(104, 12, true, (u, t, v) => {
    const a = u * Math.PI * 2, tuck = 1 - 0.09 * Math.pow(t, 9)
    v.set(...scalp(a, 0.02 + (edge(a) - 0.02) * t, (r + groove(a, t) * Math.sin(Math.min(1.6, t * 2.4))) * tuck))
  })
/** The hairline sits high at the front, dips past the ears and runs down to the nape. */
const hairline = (front: number, side: number, back: number) => (a: number) => {
  const c = Math.cos(a), k = Math.max(0, c), b = Math.max(0, -c)
  return side + (front - side) * Math.pow(k, 1.3) + (back - side) * Math.pow(b, 0.35)
}
/** Locks swept across the brow from a side parting. */
const fringe = (n: number, long: number, r: number) => Array.from({ length: n }, (_, i) => {
  const k = i / (n - 1), a = 0.95 - k * 1.95, to = a + (a > 0.42 ? 0.24 : -0.24) * (0.6 + ((i * 5) % 3) * 0.2), end = long + Math.abs(a - 0.4) * 0.26 + ((i * 7) % 4) * 0.025
  return lock([scalp(0.42 + (a - 0.42) * 0.35, 0.4, r), scalp(a, 0.8, r + 0.012), scalp((a + to) / 2, (0.8 + end) / 2 + 0.03, r + 0.01), scalp(to, end, r - 0.006)], 0.036, 0.013)
})
/** Shades neighbouring strands a little apart. */
const strands = (c: string, n: number) => (a: number) => mix(c, Math.sin(a * n) + Math.sin(a * n * 0.37 + 1) > 0 ? '#ffffff' : '#000000', 0.045)

export const bob: Make = ({ head }, { dyes: [c], covered }) => {
  const soft = !covered('crown')
  // under a hat only the ends show, so the top stays flat
  const locks: THREE.BufferGeometry[] = soft ? [] : [ball(0.166, 1.02, 1, 0.92).translate(0, 0.012, -0.028)]
  for (let i = 0; i < 17; i++) {
    const a = 0.85 + (i / 16) * (Math.PI * 2 - 1.7), long = 0.17 + ((i * 7) % 5) * 0.016 + 0.07 * (1 - Math.cos(a)) * 0.5
    const g = new THREE.ConeGeometry(0.062, long, 9, 5).scale(1, 1, 0.55).rotateX(Math.PI).translate(0, -long / 2, 0), q = g.attributes.position
    for (let k = 0; k < q.count; k++) { const t = -q.getY(k) / long; q.setZ(k, q.getZ(k) + Math.sin(t * 2.6) * 0.026); q.setX(k, q.getX(k) + Math.sin(t * 3 + i) * 0.014) }
    g.rotateY(a).translate(Math.sin(a) * 0.128, 0.085, Math.cos(a) * 0.12 - 0.012)
    g.computeVertexNormals()
    if (!soft) locks.push(g)
    else locks.push(lock([scalp(a, 0.75, 0.168), scalp(a, 1.2, 0.18), scalp(a + 0.06 * Math.sin(i), 1.62, 0.178), scalp(a + 0.1 * Math.sin(i * 2), 2.15 + ((i * 7) % 5) * 0.06 - 0.12 * Math.cos(a), 0.182)], 0.046, 0.015))
  }
  head.add(mergeGeometries(locks), c, HAIR)
  if (!soft) for (const [x, tilt] of [[-0.085, 0.5], [-0.035, 0.25], [0.05, -0.45], [0.095, -0.6]]) head.add(ball(0.05, 0.75, 0.6, 0.35), c, HAIR, [x, 0.078, 0.138 - Math.abs(x) * 0.35], [-0.3, x * 4, tilt])
  else {
    head.add(combed(hairline(0.95, 1.62, 2.05), 0.172, (a, t) => Math.sin(a * 19 + t * 3) * 0.003 + Math.sin(a * 7) * 0.003), strands(c, 19), HAIR)
    head.add(mergeGeometries(fringe(9, 1.12, 0.178)), c, HAIR)
  }
}

export const crop: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown')
  head.add(combed(hairline(1.02, 1.5, 2.25), flat ? 0.166 : 0.17, (a, t) => Math.sin(a * 23 + t * 5) * 0.0025), strands(c, 23), HAIR)
  const tufts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 90; i++) { // short tufts laid in a whorl from the crown
    const a = i * 2.4, f = 0.3 + (i / 90) * 1.75, edge = hairline(1.0, 1.5, 2.25)(a)
    if (f > edge - 0.12 || (flat && f < 1.05)) continue
    const lift = flat ? 0 : 0.002 + ((i * 7) % 5) * 0.002
    tufts.push(lock([scalp(a, f - 0.28, 0.165), scalp(a + 0.1, f, 0.173 + lift), scalp(a + 0.22, Math.min(edge + 0.1, f + 0.4), 0.172 + lift)], 0.026, 0.009, undefined, undefined, 6))
  }
  for (const s of [-1, 1]) tufts.push(lock([scalp(s * 1.25, 1.25, 0.166), scalp(s * 1.3, 1.6, 0.167), scalp(s * 1.33, 1.85, 0.16)], 0.02, 0.01))
  head.add(mergeGeometries(flat ? tufts : [...tufts, ...fringe(7, 1.0, 0.176)]), c, HAIR)
  if (flat) head.add(mergeGeometries(fringe(7, 1.16, 0.164)), c, HAIR)
}

/** Three strands crossing over one another along a path. */
function plait(path: P3[], r: number, turns: number) {
  const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
  return [0, 1, 2].map((k) => cord(Array.from({ length: 40 }, (_, i): P3 => {
    const t = i / 39, p = c.getPoint(t), w = (t * turns + k / 3) * Math.PI * 2, fat = 1 - t * 0.3
    return [p.x + Math.sin(w) * r * 1.05 * fat, p.y, p.z + Math.sin(w * 2) * r * 0.62 * fat]
  }), r * 0.86, false, 60))
}
export const braids: Make = ({ head }, { dyes: [c], covered, girth }) => {
  const flat = covered('crown')
  const part = (a: number) => Math.exp(-Math.pow(Math.sin(a) * 9, 2)) // a parting down the middle
  head.add(combed(hairline(0.98, 1.72, 2.35), flat ? 0.167 : 0.176, (a, t) => Math.sin(a * 21) * 0.0025 - part(a) * (flat ? 0 : 0.011) * (1 - t * 0.4)), strands(c, 21), HAIR)
  // they lie on whatever is worn over the chest
  const lie = (y: number, x: number) => { const [rx, rz] = girth(HEAD_Y + y); return rz * Math.sqrt(Math.max(0.1, 1 - (x / rx) ** 2)) + 0.028 }
  for (const s of [-1, 1]) {
    const path: P3[] = [...(covered('nape') && !flat ? [[s * 0.124, -0.07, 0.055], [s * 0.132, -0.15, 0.105], [s * 0.13, -0.22, Math.max(0.15, lie(-0.22, 0.13))]] as P3[] // from inside a hood
      : [[s * 0.142, -0.05, 0.0], [s * 0.158, -0.13, 0.035], [s * 0.155, -0.21, Math.max(0.1, lie(-0.21, 0.155))]] as P3[]), [s * 0.138, -0.31, lie(-0.31, 0.138)], [s * 0.125, -0.41, lie(-0.41, 0.125)]]
    for (const g of plait(path, 0.02, 3)) head.add(g, c, HAIR)
    const e = path[4]
    head.add(new THREE.TorusGeometry(0.017, 0.007, 6, 14).rotateX(Math.PI / 2), '#8f5a44', LEATHER, [e[0], e[1] + 0.004, e[2]])
    head.add(lock([[e[0], e[1] + 0.01, e[2]], [e[0], e[1] - 0.035, e[2] + 0.006], [e[0] - s * 0.008, e[1] - 0.075, e[2]]], 0.022, 0.016, (t) => Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)), [e[0], e[1], 0]), c, HAIR)
    if (!flat) head.add(lock([scalp(s * 0.12, 0.72, 0.176), scalp(s * 0.6, 1.0, 0.184), scalp(s * 1.05, 1.4, 0.182), scalp(s * 1.3, 1.75, 0.17)], 0.03, 0.012), c, HAIR)
    head.add(lock([scalp(s * 0.72, 1.05, 0.168), scalp(s * 0.95, 1.5, 0.176), scalp(s * 0.98, 1.9, 0.165)], 0.013, 0.008), c, HAIR)
  }
}

export const bun: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown')
  head.add(combed(hairline(0.98, 1.58, 2.3), flat ? 0.167 : 0.175, (a, t) => Math.sin(a * 26 + Math.sin(a) * 2) * 0.003 + 0.004 * t), strands(c, 26), HAIR)
  if (!covered('nape')) {
    // a coil of hair: high on the head, or at the nape when a hat needs the room
    const coil: Shape = (p, a, t) => { const w = 1 + 0.085 * Math.sin(a * 5 + t * 7) * Math.sin(t * Math.PI); p.x *= w; p.z *= w }
    const g = loft([[0, 0.05, 0.05], [0.018, 0.076, 0.072], [0.05, 0.08, 0.076], [0.082, 0.055, 0.052], [0.092, 0.018, 0.018], [0.084, 0.001, 0.001]], coil, 60, 5)
    head.add(g, strands(c, 5), HAIR, flat ? [0.01, -0.085, -0.135] : [0, 0.145, -0.085], flat ? [-1.75, 0, 0] : [-0.5, 0, 0])
  }
  const wisps: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    wisps.push(lock([scalp(s * 0.75, 1.02, 0.168), scalp(s * 0.98, 1.45, 0.178), scalp(s * 0.94, 1.85, 0.172), scalp(s * 1.06, 2.15, 0.165)], 0.013, 0.007))
    wisps.push(lock([scalp(Math.PI - s * 0.3, 1.8, 0.168), scalp(Math.PI - s * 0.36, 2.1, 0.17), scalp(Math.PI - s * 0.2, 2.35, 0.17)], 0.012, 0.007))
  }
  head.add(mergeGeometries([...wisps, ...fringe(6, flat ? 1.12 : 1.02, flat ? 0.164 : 0.172)]), c, HAIR)
}

// ── hats ────────────────────────────────────────────────────────
const TILT: [P3, P3] = [[0, 0.066, -0.012], [-0.2, 0, 0]]
export const woolHat: Make = ({ head }, { dyes: [c] }) => { // slouchy and ribbed
  const ribs = (depth: number): Shape => (p, a, t) => rib(24, depth * Math.min(1, (1 - t) * 3 + 0.3))(p, a, t)
  head.add(loft([[-0.02, 0.176, 0.174], [0.005, 0.187, 0.185], [0.05, 0.186, 0.184], [0.066, 0.172, 0.17]], ribs(0.022), 96, 3), c, KNIT, ...TILT)
  head.add(loft([[0.045, 0.174, 0.172], [0.12, 0.166, 0.17, -0.012], [0.178, 0.116, 0.128, -0.045], [0.198, 0.05, 0.06, -0.08], [0.196, 0.001, 0.001, -0.092]], ribs(0.014), 96, 4), c, KNIT, ...TILT)
}
export const strawHat: Make = ({ head }, { dyes: [c, band] }) => {
  const plaited = (from: number, n: number) => (a: number, t: number) => mix(c, Math.sin((t * n + from) * Math.PI) * Math.sin(a * 28) > 0 ? '#fff0c8' : '#4a3018', 0.13)
  const wave: Shape = (p, a, t) => { p.y += Math.min(1, t * 1.2) * (Math.sin(a * 3 + 0.8) * 0.012 + Math.sin(a * 5) * 0.005 - Math.pow(Math.abs(Math.sin(a)), 2) * 0.018) }
  head.add(loft([[-0.004, 0.172, 0.172], [0.0, 0.2, 0.2], [-0.012, 0.25, 0.25], [-0.022, 0.298, 0.3], [-0.03, 0.318, 0.322], [-0.038, 0.314, 0.318], [-0.034, 0.29, 0.292]], wave, 84, 3), plaited(0, 13), LINEN, ...TILT)
  head.add(loft([[-0.008, 0.178, 0.178], [0.06, 0.173, 0.174], [0.12, 0.16, 0.162], [0.152, 0.128, 0.13], [0.162, 0.07, 0.072], [0.163, 0.001, 0.001]], undefined, 84, 3), plaited(0.5, 14), LINEN, ...TILT)
  head.add(loft([[-0.002, 0.182, 0.182], [0.006, 0.186, 0.186], [0.044, 0.182, 0.183], [0.05, 0.176, 0.177]], undefined, 60, 2), band, KNIT, ...TILT)
  for (const [x, z] of [[0.05, -0.33], [0.085, -0.305]]) head.add(lock([[x * 0.5, 0.085, -0.19], [x * 0.7, 0.06, -0.26], [x, 0.035, z], [x * 1.1, -0.06, z - 0.018]], 0.02, 0.003, (t) => 0.8 + t * 0.35), band, KNIT)
}
export const beret: Make = ({ head }, { dyes: [c] }) => { // soft felt that flops to one side
  const flop: Shape = (p, a, t) => { const k = Math.min(1, t * 2); p.x += k * 0.028; p.y += k * (-Math.sin(a) * 0.026 - Math.max(0, -Math.cos(a)) * 0.02 + Math.sin(a * 4 + 1) * 0.004) }
  const rot: P3 = [-0.24, 0, 0]
  head.add(loft([[-0.012, 0.171, 0.171], [0.012, 0.176, 0.176], [0.026, 0.176, 0.176]], undefined, 60, 2), mix(c, '#000000', 0.12), KNIT, TILT[0], rot)
  head.add(loft([[0.016, 0.172, 0.172], [0.034, 0.2, 0.2], [0.066, 0.224, 0.226, -0.008], [0.098, 0.208, 0.212, -0.014], [0.13, 0.13, 0.14, -0.018], [0.14, 0.05, 0.05, -0.018], [0.139, 0.001, 0.001, -0.018]], flop, 80, 5), c, { fuzz: 0.6 }, TILT[0], rot)
  head.add(cord([[0.028, 0.13, -0.018], [0.03, 0.15, -0.02], [0.038, 0.166, -0.024]], 0.006), c, { fuzz: 0.6 }, TILT[0], rot)
}
export const headscarf: Make = ({ head }, { dyes: [c, edge] }) => { // folded cloth, tied at the nape
  const drape: Shape = (p, a, t) => {
    const back = Math.max(0, -Math.cos(a)), k = t * t
    p.y -= k * (back * 0.115 + Math.pow(Math.abs(Math.sin(a)), 3) * 0.035)
    const w = 1 + k * Math.sin(a * 13 + 2) * 0.012 * (0.3 + back) - k * back * 0.05
    p.x *= w
    p.z *= w
  }
  head.add(loft([[0.2, 0.001, 0.001, -0.02], [0.196, 0.06, 0.06, -0.02], [0.165, 0.128, 0.13, -0.015], [0.1, 0.178, 0.178, -0.012], [0.05, 0.187, 0.186, -0.012], [0.02, 0.186, 0.186, -0.012]], drape, 72, 5), (_, t) => (t > 0.86 && t < 0.95 ? edge : c), LINEN, [0, 0.036, 0], [-0.2, 0, 0])
  const z = -0.178, y = -0.09
  head.add(loft([[0.022, 0.012, 0.012], [0.012, 0.03, 0.022], [-0.012, 0.028, 0.022], [-0.022, 0.012, 0.012]], rib(5, 0.08), 24, 4), c, LINEN, [0, y, z], [0, 0, 0.3])
  for (const s of [-1, 1]) head.add(lock([[0, y, z], [s * 0.03, y - 0.05, z - 0.022], [s * 0.05, y - 0.13, z - 0.012]], 0.032, 0.005, (t) => 0.35 + Math.sin(t * 2.2) * 0.75 * (1 - t * 0.55)), (_, t) => (t > 0.8 ? edge : c), LINEN)
}
export const hood: Make = ({ head }, { dyes: [c, lining] }) => {
  const rings: Ring[] = [[-0.225, 0.13, 0.135, -0.01], [-0.16, 0.168, 0.165, -0.012], [-0.06, 0.196, 0.192, -0.016], [0.06, 0.2, 0.202, -0.022], [0.145, 0.172, 0.19, -0.032], [0.205, 0.115, 0.15, -0.05], [0.232, 0.045, 0.1, -0.068], [0.236, 0.001, 0.07, -0.075]]
  // the opening narrows towards the brow
  const gap = (t: number) => 0.5 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - Math.max(0, t - 0.68) * 1.5
  const drape: Shape = (p, a, t) => { // slumps towards the back
    const back = Math.min(1.2, Math.max(0, -p.z / 0.2)), k = back * back * THREE.MathUtils.smoothstep(p.y, 0.02, 0.2)
    p.y -= k * 0.07
    p.z -= k * 0.02
    const w = 1 + Math.sin(a * 7 + t * 5) * 0.012
    p.x *= w
    p.z *= w
  }
  for (const [k, paint] of [[1, c], [0.965, lining]] as const) head.add(loft(rings.map(([y, x, z, d]): Ring => [y * k, x * k, z * k, d]), drape, 48, 4, gap), paint, KNIT)
  const edge = (s: number) => Array.from({ length: 18 }, (_, i): P3 => { // a turned edge around the face
    const t = i / 17, j = t * (rings.length - 1), n = Math.min(rings.length - 2, j | 0), f = j - n, v = new THREE.Vector3(), a = s > 0 ? gap(t) : Math.PI * 2 - gap(t)
    const at = (k: number) => (rings[n][k] ?? 0) + ((rings[n + 1][k] ?? 0) - (rings[n][k] ?? 0)) * f
    v.set(Math.sin(a) * at(1), at(0), Math.cos(a) * at(2) + at(3))
    drape(v, a, t)
    return [v.x, v.y, v.z]
  })
  head.add(cord([...edge(1), ...edge(-1).reverse().slice(1)], 0.011, false, 120), lining, KNIT)
}
