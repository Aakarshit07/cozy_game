import * as THREE from 'three'
import { box } from '../../world/bits'
import { KNIT, LEATHER, LINEN, METAL, SKIN, SOLE, TWILL, cord, lock, loft, mix, profile, skinned, type Finish, type P3, type Ring, type Shape } from '../cloth'
import type { Make } from '../clothes'
import { SHOULDER, SKIRT, both, hand, sleeve, sling } from './body'
import { hip, knee, seat, sole } from './legs'

const { smoothstep, lerp } = THREE.MathUtils
export const OUTLINE: Record<string, Ring[]> = {
  'navy-dress': [[1.2, 0.072, 0.067], [1.13, 0.151, 0.106], [1.06, 0.166, 0.122], [0.98, 0.17, 0.129], [0.81, 0.149, 0.119], [0.72, 0.172, 0.148], [0.55, 0.208, 0.188], [0.36, 0.242, 0.226], [0.27, 0.254, 0.24]],
  knotted: [[1.2, 0.072, 0.067], [1.13, 0.149, 0.105], [0.98, 0.169, 0.129], [0.86, 0.157, 0.126], [0.78, 0.158, 0.128], [0.68, 0.176, 0.146], [0.63, 0.178, 0.148]],
  jacket: [[1.2, 0.092, 0.084, -0.004], [1.13, 0.17, 0.126], [0.98, 0.202, 0.16], [0.8, 0.2, 0.166], [0.68, 0.212, 0.18], [0.6, 0.22, 0.19]],
}
export const COLLAR: Record<string, Ring[][]> = { jacket: [[[1.245, 0.098, 0.092], [1.2, 0.112, 0.1], [1.16, 0.172, 0.13], [1.118, 0.2, 0.156]]] }
const facing = (a: number) => Math.max(0, Math.cos(a))
const neckline = (a: number) => (Math.cos(a) < 0 ? 1.185 : 1.185 - 0.205 * (1 - smoothstep(Math.abs(Math.sin(a)) * 1.08, -0.35, 0.8)) / 0.79)
const skirtFall = (a: number, y: number) => { const f = THREE.MathUtils.clamp((0.78 - y) / 0.56, 0, 1); return 1 + f * (Math.sin(a * 9 + 0.5) * 0.035 + Math.sin(a * 5) * 0.022) }
const gown = profile(OUTLINE['navy-dress']), snug = profile(OUTLINE.knotted)
const opening = (t: number) => 0.44 - 0.06 * Math.sin(t * Math.PI) + 0.06 * t
const jacketCut: Shape = (p, a, t) => { const w = 1 + t * t * Math.sin(a * 6 + 1) * 0.018 + Math.sin(a * 4 + t * 11) * 0.008; p.x *= w; p.z *= w }

export const SHELL: Record<string, (outline: Ring[]) => THREE.BufferGeometry[]> = {
  'navy-dress': () => [skinned(66, 26, true, (u, t, v) => {
    const a = u * Math.PI * 2, y = lerp(neckline(a), 0.28, Math.pow(t, 0.85)), [x, z] = gown(y), w = 1.012 * skirtFall(a, y)
    v.set(Math.sin(a) * x * w, y, Math.cos(a) * z * w)
  })],
  knotted: () => [loft(OUTLINE.knotted, undefined, 36, 3)],
  jacket: (outline) => [loft(outline, jacketCut, 56, 3, opening)],
}

const FOLDS = [-0.78, -0.42, -0.2, 0.05, 0.24, 0.5, 0.86]
const fold = (a: number, thin: number) => FOLDS.reduce((n, at, i) => Math.max(n, (1 - (i % 3) * 0.22) * Math.exp(-(((a - at) / thin) ** 2))), 0)
const shadow = (a: number, thin: number) => FOLDS.reduce((n, at, i) => Math.max(n, (1 - (i % 3) * 0.25) * Math.exp(-(((a - at + Math.sign(at) * thin * 1.1) / thin) ** 2))), 0)
const CLOTH: Finish = { weave: 0.012, fuzz: 0.2 }, turnOf = (a: number) => (a > Math.PI ? a - Math.PI * 2 : a)
const seam = (y: (a: number) => number, from: number, to: number, n = 26) => cord(Array.from({ length: n }, (_, i): P3 => { const a = lerp(from, to, i / (n - 1)), h = y(a), [x, z] = gown(h); return [Math.sin(a) * (x * 1.012 + 0.002), h + 0.004 * smoothstep(h, 1.08, 1.16), Math.cos(a) * (z * 1.012 + 0.002)] }), 0.0016, false, n + 6, 4)
export const navyDress: Make = (bolts, { dyes: [c, white], skin, covered, outline }) => {
  const { body, arms, elbows } = bolts, thread = mix(c, white, 0.72), soft = (k: number) => mix(white, '#8d8794', Math.round(k * 64) / 100)
  for (const g of SHELL['navy-dress'](outline)) body.add(g, c, { ...SKIRT, fuzz: 0.2, move: 'gown', layer: 0 })
  body.add(loft([[1.256, 0.057, 0.057, -0.006], [1.27, 0.062, 0.062, -0.005], [1.268, 0.068, 0.068, -0.005], [1.24, 0.069, 0.069, -0.003], [1.212, 0.074, 0.073], [1.198, 0.08, 0.077]], (p, a, t) => { const w = 1 + (0.03 * Math.sin(a * 3 + 0.7) * (1 - t) + 0.05 * fold(turnOf(a) * 0.8, 0.09) * t) * smoothstep(t, 0.2, 0.4); p.x *= w; p.z *= w; p.y += 0.004 * Math.sin(a * 2 + 1) * (1 - t) }, 64, 2), (a, t) => soft(smoothstep(t, 0.15, 1) * shadow(turnOf(a) * 0.8, 0.055)), CLOTH)
  body.add(loft([[1.206, 0.078, 0.076], [1.202, 0.086, 0.083], [1.188, 0.088, 0.085], [1.18, 0.081, 0.079]], (p, a) => { const w = 1 + 0.018 * fold(turnOf(a) * 0.8, 0.07); p.x *= w; p.z *= w; p.y -= 0.007 * facing(a) }, 48, 2), soft(0.12), CLOTH)
  body.add(loft([[1.19, 0.08, 0.077], [1.165, 0.106, 0.087], [1.13, 0.147, 0.103], [1.06, 0.161, 0.118], [0.965, 0.163, 0.122]], (p, a, t) => { const turn = turnOf(a), w = 1 + 0.06 * fold(turn * lerp(1.25, 0.72, t), lerp(0.05, 0.085, t)) * (1 - 0.62 * t) * smoothstep(0.8 - Math.abs(turn), 0, 0.3) - 0.03 * smoothstep(Math.abs(turn), 0.45, 0.75) * (1 - t); p.x *= w; p.z *= w }, 62, 2, (t) => -lerp(0.78, 1.05, smoothstep(t, 0, 0.6))), (a, t) => { const turn = ((a / (Math.PI * 2)) * 2 - 1) * lerp(0.78, 1.05, smoothstep(t, 0, 0.6)) * lerp(1.25, 0.72, t); return soft((0.95 - t * 0.35) * shadow(turn, lerp(0.045, 0.06, t))) }, CLOTH)
  for (const drop of [0.014, 0.024]) body.add(seam((a) => neckline(a) - drop * (1 + facing(a) * 0.35), -1.02, 1.02), thread, LINEN)
  body.add(new THREE.SphereGeometry(0.0085, 10, 6).scale(1, 1, 0.5), mix(c, '#000000', 0.45), SOLE, [0, 0.905, gown(0.905)[1] * 1.012 + 0.002])
  const full: Shape = (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 13) * 0.035; p.x *= w; p.z *= w }
  both((s, i) => {
    const bent: Shape = (p, a, t) => { full(p, a, t); p.x += s * 0.03 * t }
    if (!covered('sleeves')) {
      sleeve(bolts, i, [...SHOULDER, [-0.045, 0.058, 0.06], [-0.11, 0.06, 0.062], [-0.2, 0.054, 0.056, 0.008], [-0.3, 0.05, 0.052, 0.022], [-0.365, 0.045, 0.047, 0.031]], bent, 20, c, LINEN)
      for (const y of [-0.012, -0.024]) arms[i].add(new THREE.TorusGeometry(0.0555 - y * 0.06, 0.0016, 4, 26).rotateX(Math.PI / 2 + 0.1).scale(1, 1, 1.03), thread, LINEN, [0, y, 0], [0, 0, s * 0.5])
    }
    elbows[i].add(loft([[-0.348, 0.044, 0.046, 0.029], [-0.352, 0.049, 0.051, 0.03], [-0.378, 0.047, 0.049, 0.032], [-0.382, 0.038, 0.04, 0.032]], undefined, 20, 2), mix(c, '#000000', 0.18), LINEN, [s * 0.03, 0, 0])
    hand(elbows[i], s, skin)
  })
}

export const jacket: Make = (bolts, { dyes: [c, pale], outline }) => {
  const { body, elbows } = bolts, way: Finish = { ...TWILL, move: 'skirt', layer: 2.6, sway: SKIRT.sway }, line = mix(c, '#2a0a0a', 0.42)
  for (const g of SHELL.jacket(outline)) body.add(g, c, way)
  const wide = profile(outline), [low, hemX, hemZ] = outline[outline.length - 1]
  const edge = (s: number) => Array.from({ length: 14 }, (_, i): P3 => { const t = i / 13, v = new THREE.Vector3(), a = s > 0 ? opening(t) : Math.PI * 2 - opening(t); const rings = outline, j = t * (rings.length - 1), n = Math.min(rings.length - 2, j | 0), f = j - n; v.set(Math.sin(a) * lerp(rings[n][1], rings[n + 1][1], f), lerp(rings[n][0], rings[n + 1][0], f), Math.cos(a) * lerp(rings[n][2], rings[n + 1][2], f)); jacketCut(v, a, t); return [v.x, v.y, v.z] })
  both((s) => body.add(cord(edge(s), 0.006, false, 24, 5), mix(c, '#2a0a0a', 0.2), way))
  body.add(loft([[low + 0.008, hemX - 0.001, hemZ - 0.001], [low - 0.004, hemX + 0.006, hemZ + 0.006], [low - 0.014, hemX - 0.001, hemZ - 0.001]], (p, a) => jacketCut(p, a, 1), 64, 2, () => opening(1)), mix(c, '#2a0a0a', 0.2), way)
  const yoke = (y: number, from: number, to: number) => cord(Array.from({ length: 12 }, (_, i): P3 => { const a = lerp(from, to, i / 11), [x, z] = wide(y); return [Math.sin(a) * (x + 0.003), y, Math.cos(a) * (z + 0.003)] }), 0.0022, false, 14, 4)
  body.add(yoke(0.985, 0.42, 1.25), line, way)
  body.add(yoke(0.985, -0.42, -1.25), line, way)
  body.add(yoke(1.02, Math.PI - 1.2, Math.PI + 1.2), line, way)

  const g0 = 0.42
  body.add(skinned(44, 7, false, (u, t, v) => {
    const a = lerp(g0, Math.PI * 2 - g0, u), front = Math.pow(facing(a), 1.4), point = Math.pow(Math.max(0, 1 - Math.abs(Math.min(u, 1 - u) - 0.045) / 0.13), 1.3)
    const turn = smoothstep(t, 0, 0.32), y = 1.2 + 0.04 * Math.sin(turn * Math.PI * 0.5) - smoothstep(t, 0.25, 1) * (0.082 + point * 0.06) - front * 0.02, r = 0.087 + 0.004 * turn, [x, z] = wide(y), over = smoothstep(t, 0.3, 0.75)
    v.set(Math.sin(a) * lerp(r, Math.max(r + 0.008, x + 0.028), over), y, Math.cos(a) * lerp(r * 0.96, Math.max(r + 0.004, z + 0.028), over) - 0.004)
  }), (_, t) => mix(pale, '#7a6a68', t < 0.2 ? 0.2 : 0), CLOTH)
  both((s, i) => {
    sleeve(bolts, i, [[0.058, 0.004, 0.004], [0.047, 0.037, 0.038], [0.004, 0.058, 0.06], [-0.09, 0.067, 0.069], [-0.2, 0.067, 0.069, 0.007], [-0.265, 0.069, 0.071, 0.014]], (p, a, t) => { const w = 1 + Math.sin(a * 4 + t * 12) * 0.03; p.x *= w; p.z *= w; p.x += s * 0.022 * t }, 22, c, TWILL)
    elbows[i].add(loft([[-0.232, 0.066, 0.068, 0.011], [-0.236, 0.077, 0.079, 0.011], [-0.262, 0.08, 0.082, 0.014], [-0.298, 0.077, 0.079, 0.018], [-0.306, 0.069, 0.071, 0.019], [-0.296, 0.056, 0.058, 0.018]], (p, a) => { const w = 1 + Math.sin(a * 3 + 1) * 0.025; p.x *= w; p.z *= w }, 24, 2), pale, LINEN, [s * 0.022, 0, 0])
  })
}

export const knotted: Make = (bolts, { dyes: [c, sash], skin, covered, outline }) => {
  const { body, elbows } = bolts, ahead = (y: number) => snug(y)[1]
  for (const g of SHELL.knotted(outline)) body.add(g, c, SKIRT)
  body.add(loft([[1.252, 0.058, 0.058, -0.007], [1.266, 0.063, 0.063, -0.006], [1.258, 0.069, 0.068, -0.004], [1.21, 0.081, 0.077], [1.18, 0.1, 0.086]], undefined, 36, 3), (_, t) => (t < 0.38 ? sash : c), LINEN)
  for (const x of [-0.008, 0.008]) body.add(cord([1.245, 1.2, 1.16, 1.1, 1.02, 0.94, 0.87].map((y): P3 => [x, y, (y > 1.17 ? lerp(0.068, 0.092, (1.245 - y) / 0.075) : ahead(y)) + 0.002]), 0.0028, false, 16, 4), sash, KNIT)
  for (const y of [1.205, 1.135, 1.065, 0.995, 0.925]) {
    const z = (y > 1.17 ? 0.086 : ahead(y)) + 0.005, wide = y > 1.17 ? 0.028 : 0.042, back = (x: number) => z * Math.sqrt(1 - (x / (snug(Math.min(y, 1.13))[0] + 0.02)) ** 2)
    body.add(cord([[-wide, y, back(wide)], [-wide * 0.5, y + 0.002, back(wide * 0.5) + 0.002], [0, y, z + 0.003], [wide * 0.5, y + 0.002, back(wide * 0.5) + 0.002], [wide, y, back(wide)]], 0.0027, false, 8, 4), sash, KNIT)
    for (const x of [-wide, 0, wide]) body.add(new THREE.SphereGeometry(x ? 0.0052 : 0.0068, 6, 4), sash, KNIT, [x, y, x ? back(wide) : z + 0.004])
  }
  body.add(loft([[0.882, 0.158, 0.128], [0.876, 0.167, 0.137], [0.83, 0.17, 0.142], [0.775, 0.172, 0.144], [0.757, 0.17, 0.142], [0.75, 0.16, 0.132]], (p, a, t) => { const w = 1 + 0.016 * Math.sin(t * 17 + Math.sin(a + 0.6) * 2.2); p.x *= w; p.z *= w; p.y += Math.sin(a + 0.4) * 0.008 }, 40, 3), (a, t) => mix(sash, '#6f6256', Math.sin(t * 17 + Math.sin(a + 0.6) * 2.2) < -0.6 ? 0.22 : 0), LINEN)
  body.add(skinned(18, 11, false, (u, t, v) => {
    const a = lerp(0.42, 1.42, u) + t * 0.06 * Math.sin(u * 9), y = lerp(0.8, 0.45 - 0.13 * u + 0.012 * Math.sin(u * 14), t), free = 1 - smoothstep(y, 0.5, 0.61), out = free * (0.03 + Math.sin(u * 15 + t) * 0.011), [x, z] = snug(Math.max(0.64, y)), flare = Math.max(0, 0.64 - y) * 0.12
    v.set(Math.sin(a) * (x + 0.008 + out + flare), y, Math.cos(a) * (z + 0.008 + out + flare))
  }), (a, t) => mix(sash, '#6f6256', Math.sin((a / (Math.PI * 2)) * 15 + t) < -0.5 ? 0.2 : 0.04), { ...SKIRT, move: 'sash', layer: 0 })
  both((s, i) => {
    if (!covered('sleeves')) sleeve(bolts, i, [...SHOULDER, [-0.09, 0.052, 0.054], [-0.2, 0.05, 0.052, 0.008], [-0.235, 0.046, 0.048, 0.012]], (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 12) * 0.035; p.x *= w; p.z *= w; p.x += s * 0.02 * t }, 20, c, LINEN)
    const wound = (a: number, t: number) => { const k = t * 6.5 + (s * a) / (Math.PI * 2); return k - Math.floor(k) }
    elbows[i].add(loft([[-0.215, 0.036, 0.038, 0.012], [-0.222, 0.043, 0.045, 0.012], [-0.28, 0.042, 0.044, 0.019], [-0.33, 0.038, 0.04, 0.027], [-0.375, 0.034, 0.037, 0.034], [-0.38, 0.026, 0.028, 0.034]], (p, a, t) => { const w = 1 + 0.085 * wound(a, t); p.x = p.x * w + s * 0.03; p.z *= w }, 18, 4), (a, t) => mix(sash, '#6f6256', wound(a, t) < 0.25 ? 0.38 : 0), LINEN)
    hand(elbows[i], s, i ? skin : '#2f2d30')
    if (!i) for (const [x, z] of [[0.022, 0.016], [0.026, 0.034], [0.028, 0.052], [0.03, 0.068]]) elbows[i].add(new THREE.CapsuleGeometry(0.0095, 0.012, 3, 7), skin, SKIN, [s * x, -0.452 + Math.abs(z - 0.04) * 0.3, z])
  })
}

export const chestStrap: Make = (bolts, fit) => {
  const [c] = fit.dyes, hang = sling(bolts, fit, { height: 0.74, low: -0.03, high: 0.03, long: 0.05, away: 0.15, tilt: 0, inner: () => 0.006, tie: [0, 0.006, 0.034], width: 0.018, buckle: 14 }, c)
  hang(box(0.008, 0.026, 0.05, 0.003), mix(c, '#000000', 0.25), LEATHER)
  hang(new THREE.TorusGeometry(0.017, 0.0032, 5, 14).rotateY(Math.PI / 2), '#b9b4a8', METAL, [-0.007, 0, 0])
  hang(lock([[-0.004, 0, 0.012], [-0.012, -0.05, 0.02], [-0.008, -0.115, 0.024]], 0.014, 0.003, () => 1, [0.2, -0.05, 0.02], 5), c, LEATHER)
}

export const looseTrousers: Make = ({ body, legs, shins }, { dyes: [c], covered }) => {
  seat(body, c, 1.02)
  const full: Shape = (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 7) * 0.035 + Math.sin(a * 9 - t * 5) * 0.012; p.x *= w; p.z *= w }
  both((s, i) => {
    legs[i].add(loft([...hip(0.092), [0, 0.092, 0.096], [-0.12, 0.093, 0.1], [-0.22, 0.09, 0.095], [-0.3, 0.076, 0.08], [-0.335, 0.02, 0.02]], full, 28), c, TWILL, [s * 0.008, 0, 0])
    shins[i].add(loft([...knee(0.083), [0, 0.084, 0.089], [-0.045, 0.091, 0.097], [-0.09, 0.092, 0.097], [-0.122, 0.078, 0.082], ...(covered('calf') ? [[-0.13, 0.06, 0.064]] : [[-0.2, 0.056, 0.06, 0.002], [-0.225, 0.05, 0.054, 0.003]]) as Ring[]], full, 28), c, TWILL, [s * 0.008 * (covered('calf') ? 1 : 0.6), 0, 0])
  })
}

export const tallLaced: Make = ({ shins, feet }, { dyes: [c, lace] }) => both((_, i) => {
  const shaft: Ring[] = [[-0.075, 0.07, 0.074], [-0.082, 0.079, 0.083], [-0.095, 0.079, 0.083], [-0.13, 0.073, 0.078, 0.001], [-0.2, 0.063, 0.071, 0.004], [-0.245, 0.06, 0.067, 0.003], [-0.28, 0.044, 0.05], [-0.296, 0.004, 0.004]], dark = mix(c, '#000000', 0.25)
  shins[i].add(loft(shaft, undefined, 22, 2), (_, t) => (t < 0.3 ? mix(c, '#ffffff', 0.05) : c), LEATHER)
  const near = profile(shaft), z = (y: number) => near(y)[1] + 0.004
  shins[i].add(lock([[0, -0.066, z(-0.09) - 0.004], [0, -0.12, z(-0.12)], [0, -0.17, z(-0.17)], [0, -0.225, z(-0.225)]], 0.021, 0.004, (t) => 1 - t * 0.2, [0, -0.15, 0], 6), dark, LEATHER)
  feet[i].add(loft([[-0.186, 0.004, 0.004], [-0.194, 0.034, 0.036], [-0.212, 0.056, 0.062, 0.003], [-0.235, 0.062, 0.074, 0.008], [-0.27, 0.065, 0.095, 0.03], [-0.32, 0.068, 0.115, 0.045]], undefined, 22, 2), c, LEATHER)
  feet[i].add(new THREE.SphereGeometry(0.066, 16, 10).scale(1, 0.62, 1.15), mix(c, '#000000', 0.1), LEATHER, [0, -0.285, 0.09])
  const cross = (y: number, drop: number, deep: (y: number) => number, w: number) => [-1, 1].map((d) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-w, y], [0, y - drop / 2], [w, y - drop]].map(([x, h]) => new THREE.Vector3(d * x, h, deep(h) + (x ? -0.005 : 0.004)))), 5, 0.0032, 4))
  for (let k = 0; k < 6; k++) for (const g of cross(-0.096 - k * 0.0215, 0.0215, z, 0.024)) shins[i].add(g, lace, KNIT)
  for (const [y, deep] of [[-0.232, 0.084], [-0.25, 0.103]]) for (const g of cross(y, 0.014, (h) => deep + (y - h) * 0.9, 0.024)) feet[i].add(g, lace, KNIT)
  sole(feet[i], c)
})
