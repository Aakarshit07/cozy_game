import * as THREE from 'three'
import { box } from '../../world/bits'
import { KNIT, LEATHER, LINEN, METAL, SKIN, SOLE, TWILL, ball, cord, lock, loft, mix, rib, type Bolt, type Finish, type P3, type Paint, type Ring, type Shape } from '../cloth'
import type { Bolts, Fit, Make } from '../clothes'
import { SCARF, restOver, type Girth } from '../layers'

const BELT = '#6a4c35', DARK = '#46352a'
export const BRASS = '#c7a25c'
export const SKIRT: Finish = { ...LINEN, move: 'skirt', layer: 1, sway: (p) => THREE.MathUtils.smoothstep(p.y, 0.72, 0.56) === 1 ? 0 : 1 - THREE.MathUtils.smoothstep(p.y, 0.56, 0.72) }
export const both = (f: (s: number, i: number) => void) => [-1, 1].forEach(f)
export const wide = (w: (a: number, t: number) => number): Shape => (p, a, t) => { const k = w(a, t); p.x *= k; p.z *= k }

export const OUTLINE: Record<string, Ring[]> = {
  tunic: [[1.2, 0.07, 0.065], [1.13, 0.15, 0.105], [0.98, 0.172, 0.13], [0.8, 0.152, 0.122], [0.66, 0.192, 0.162], [0.5, 0.222, 0.192]],
  jumper: [[1.2, 0.074, 0.07], [1.13, 0.155, 0.11], [0.98, 0.178, 0.137], [0.8, 0.172, 0.143], [0.72, 0.18, 0.152], [0.695, 0.172, 0.145]],
  dress: [[1.2, 0.07, 0.065], [1.13, 0.15, 0.105], [0.98, 0.17, 0.129], [0.81, 0.148, 0.118], [0.74, 0.176, 0.15], [0.55, 0.23, 0.208], [0.35, 0.272, 0.25]],
  mantle: [[1.225, 0.082, 0.078, -0.005], [1.175, 0.175, 0.125], [1.1, 0.25, 0.172], [0.97, 0.285, 0.212], [0.84, 0.305, 0.24]],
  cloak: [[1.225, 0.082, 0.078, -0.005], [1.175, 0.175, 0.125], [1.1, 0.25, 0.172], [0.97, 0.283, 0.212], [0.8, 0.302, 0.236], [0.6, 0.322, 0.26], [0.4, 0.345, 0.285]],
  waistcoat: [[1.19, 0.098, 0.09, -0.004], [1.13, 0.168, 0.123], [0.98, 0.196, 0.153], [0.8, 0.186, 0.157], [0.68, 0.212, 0.184], [0.615, 0.22, 0.194]],
}
export const BOW: Record<string, Ring[][]> = { dress: [[[0.86, 0.16, 0.168], [0.77, 0.16, 0.168]]] }
const dressFolds = (a: number, y: number) => { const f = THREE.MathUtils.clamp((0.8 - y) / 0.45, 0, 1); return 1 + f * (Math.sin(a * 11 + 0.5) * 0.04 + Math.sin(a * 6) * 0.03) }
const dressCut: Shape = (p, a) => { const w = dressFolds(a, p.y); p.x *= w; p.z *= w; p.y += (w - 1) * 0.1 }
const cloakGap = (t: number) => 0.12 + Math.pow(t, 0.8) * 0.95
const cloakFall = (k: number): Shape => (p, a, t) => {
  const w = k * (1 + Math.pow(t, 1.3) * (Math.sin(a * 10 + 0.6 + t) * 0.045 + Math.sin(a * 5 + 2) * 0.03))
  p.x *= w
  p.z *= w
  p.y += t * t * (Math.sin(a * 7) * 0.008 + (1 + Math.cos(a)) * 0.05)
}
const cloakCollar = () => loft([[1.262, 0.112, 0.112, -0.014], [1.225, 0.128, 0.122, -0.012], [1.18, 0.172, 0.13, -0.004], [1.16, 0.19, 0.137]], wide((a) => 1 + Math.sin(a * 7) * 0.025), 60, 4)
const waistcoatGap = (t: number) => 0.2 + Math.abs(t - 0.45) * 0.42

export const SHELL: Record<string, (outline: Ring[]) => THREE.BufferGeometry[]> = {
  tunic: () => [loft(OUTLINE.tunic, (p, a, t) => {
    const f = Math.max(0, t - 0.55) * 2.2, w = 1 + f * (Math.sin(a * 9 + 1) * 0.055 + Math.sin(a * 5) * 0.035)
    p.x *= w
    p.z *= w
    p.y += f * Math.sin(a * 3 + 1) * 0.012
  })],
  jumper: () => [loft(OUTLINE.jumper, wide((a, t) => 1 + Math.sin(a * 5 + t * 9) * 0.014 * t), 132, 8)],
  dress: () => [loft(OUTLINE.dress, dressCut, 72, 5)],
  cloak: () => [loft(OUTLINE.cloak, cloakFall(1), 64, 4, cloakGap), cloakCollar()],
  waistcoat: () => [loft(OUTLINE.waistcoat, (p, a, t) => { const w = 1 + 0.02 * Math.sqrt(Math.abs(Math.sin(a * 7 + t * 15) * Math.sin(a * 7 - t * 15))) + t * t * Math.sin(a * 5) * 0.02; p.x *= w; p.z *= w }, 84, 6, waistcoatGap)],
}

export function sleeve({ arms, elbows }: Bolts, i: number, rings: Ring[], shape: Shape, sides: number, c: string, f: Finish) {
  const n = rings.findIndex((r) => r[0] < ELBOW), a = rings[n - 1], b = rings[n], k = (a[0] - ELBOW) / (a[0] - b[0]), at = (j: number) => (a[j] ?? 0) + ((b[j] ?? 0) - (a[j] ?? 0)) * k
  const x = at(1), z = at(2), d = at(3), knob = (up: number): Ring[] => [[ELBOW + up * 0.55 * x, x * 0.86, z * 0.86, d], [ELBOW + up * 0.88 * x, x * 0.48, z * 0.48, d], [ELBOW + up * x, 0.004, 0.004, d]]
  const top = rings[0][0], low = rings[rings.length - 1][0], whole: Shape = (p, a) => shape(p, a, (top - p.y) / (top - low))
  arms[i].add(loft([...rings.slice(0, n), [ELBOW, x, z, d], ...knob(-1)], whole, sides, 3), c, f)
  elbows[i].add(loft([...knob(1).reverse(), [ELBOW, x, z, d], ...rings.slice(n)], whole, sides, 3), c, f)
}
const ELBOW = -0.19
export const SHOULDER: Ring[] = [[0.046, 0.004, 0.004], [0.036, 0.03, 0.031], [0.0, 0.047, 0.049]]

export const tunic: Make = (bolts, { dyes: [c], skin, outline }) => {
  const { body, elbows } = bolts
  for (const g of SHELL.tunic(outline)) body.add(g, c, SKIRT)
  body.add(loft([[1.243, 0.072, 0.068], [1.238, 0.079, 0.075], [1.21, 0.086, 0.08], [1.185, 0.096, 0.083]], undefined, 32, 3), mix(c, '#000000', 0.12), LINEN)
  body.add(loft([[0.835, 0.158, 0.128], [0.81, 0.168, 0.138], [0.785, 0.166, 0.136]]), BELT, LEATHER)
  body.add(box(0.055, 0.05, 0.016, 0.01), BRASS, METAL, [0, 0.81, 0.14])
  both((s, i) => {
    sleeve(bolts, i, [...SHOULDER, [-0.09, 0.054, 0.056], [-0.2, 0.053, 0.055, 0.008], [-0.31, 0.056, 0.058, 0.022], [-0.35, 0.046, 0.048, 0.03]], (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 16) * 0.045; p.x *= w; p.z *= w; p.x += s * 0.03 * t }, 20, c, LINEN)
    elbows[i].add(loft([[-0.33, 0.05, 0.052, 0.028], [-0.35, 0.054, 0.056, 0.03], [-0.375, 0.047, 0.05, 0.032]], undefined, 20), BELT, LEATHER, [s * 0.03, 0, 0])
    hand(elbows[i], s, skin)
  })
}
export const jumper: Make = (bolts, { dyes: [c, pattern], skin, outline }) => {
  const { body, elbows } = bolts
  const yoke = (a: number, t: number) => { const y = t * 5; return (y > 0.62 && y < 0.74) || (y > 1.5 && y < 1.62) || (y > 0.92 && y < 1.36 && Math.abs(((a * 22) / Math.PI) % 2 - 1) > (y - 0.9) / 0.5) ? pattern : c }
  for (const g of SHELL.jumper(outline)) body.add(g, yoke, KNIT)
  body.add(loft([[0.725, 0.176, 0.148], [0.71, 0.182, 0.154], [0.665, 0.176, 0.149], [0.655, 0.168, 0.141]], rib(26, 0.014), 104, 2), c, KNIT)
  body.add(loft([[1.175, 0.082, 0.078], [1.2, 0.088, 0.084], [1.238, 0.084, 0.08], [1.252, 0.074, 0.07], [1.235, 0.064, 0.06]], rib(16, 0.02), 64, 2), c, KNIT)
  both((s, i) => {
    sleeve(bolts, i, [...SHOULDER, [-0.08, 0.057, 0.059], [-0.2, 0.056, 0.058, 0.008], [-0.3, 0.061, 0.063, 0.022], [-0.33, 0.05, 0.052, 0.027]], (p, a, t) => { const w = 1 + Math.sin(a * 3 + t * 14) * 0.03; p.x *= w; p.z *= w; p.x += s * 0.03 * t }, 24, c, KNIT)
    elbows[i].add(loft([[-0.32, 0.046, 0.048, 0.026], [-0.332, 0.05, 0.052, 0.028], [-0.375, 0.046, 0.048, 0.032], [-0.382, 0.04, 0.042, 0.032]], rib(13, 0.03), 52, 2), pattern, KNIT, [s * 0.03, 0, 0])
    hand(elbows[i], s, skin)
  })
}
export const dress: Make = (bolts, { dyes: [c, apron], skin, covered, outline }) => {
  const { body, arms, elbows } = bolts
  for (const g of SHELL.dress(outline)) body.add(g, (_, t) => (t > 0.955 && t < 0.985 ? apron : c), SKIRT)
  body.add(loft([[1.222, 0.068, 0.064], [1.205, 0.088, 0.082], [1.17, 0.122, 0.098], [1.162, 0.12, 0.096]], (p, a) => { p.y += Math.cos(a * 2) * 0.006 }, 40, 4), apron, LINEN)
  const over: Ring[] = [[0.81, 0.15, 0.124], [0.74, 0.181, 0.158], [0.6, 0.221, 0.202], [0.43, 0.262, 0.243]]
  const panel = loft(over, (p, a, t) => { dressCut(p, a, t); p.z *= 1.015; p.y += (1 - Math.cos(a)) * 0.06 * t }, 30, 6, (t) => -0.85 - t * 0.1)
  body.add(panel, apron, { ...SKIRT, layer: 1.6 })
  body.add(loft([[0.835, 0.15, 0.12], [0.822, 0.158, 0.129], [0.79, 0.16, 0.131], [0.78, 0.155, 0.126]], undefined, 40, 3), apron, LINEN)
  both((s, i) => {
    if (!covered('sleeves')) {
      body.add(lock([[0, 0.81, -0.14], [s * 0.04, 0.845, -0.165], [s * 0.085, 0.82, -0.155], [s * 0.05, 0.785, -0.16], [0, 0.808, -0.148]], 0.017, 0.006, () => 0.9, [0, 0.81, 0]), apron, LINEN)
      body.add(lock([[0, 0.8, -0.145], [s * 0.025, 0.7, -0.19], [s * 0.05, 0.58, -0.235]], 0.022, 0.004, (t) => 0.6 + t * 0.4, [0, 0.7, 0]), apron, { ...SKIRT, layer: 1.6 })
    }
    if (!covered('sleeves')) arms[i].add(loft([[0.05, 0.004, 0.004], [0.04, 0.034, 0.036], [0.0, 0.058, 0.062], [-0.1, 0.07, 0.074], [-0.145, 0.064, 0.067, 0.004], [-0.168, 0.046, 0.048, 0.006]], (p, a, t) => { const w = 1 + Math.sin(a * 9) * 0.05 * Math.sin(t * Math.PI); p.x *= w; p.z *= w; p.x += s * 0.016 * t }, 45), c, LINEN)
    if (!covered('sleeves')) arms[i].add(loft([[-0.155, 0.046, 0.048, 0.006], [-0.163, 0.051, 0.053, 0.006], [-0.18, 0.047, 0.049, 0.007]], undefined, 24, 2), apron, LINEN, [s * 0.017, 0, 0])
    sleeve(bolts, i, [[-0.12, 0.04, 0.042, 0.005], [-0.18, 0.04, 0.042, 0.007], [-0.26, 0.036, 0.038, 0.016], [-0.36, 0.03, 0.032, 0.032], [-0.385, 0.028, 0.032, 0.036]], (p, _, t) => { p.x += s * (0.01 + 0.02 * t) }, 18, skin, SKIN)
    hand(elbows[i], s, skin)
  })
}
export function hand(arm: { add: (g: THREE.BufferGeometry, c: string, f: Finish, p: P3, r?: P3) => void }, s: number, skin: string) {
  arm.add(ball(0.043, 0.75, 1.2, 0.95), skin, SKIN, [s * 0.03, -0.41, 0.04])
  arm.add(ball(0.017, 0.9, 1.7, 0.9), skin, SKIN, [s * 0.008, -0.4, 0.075], [-0.4, 0, 0])
}

const { smoothstep } = THREE.MathUtils
const cape = (far: number): Finish => ({ ...KNIT, move: 'cape', sway: (p) => (1 - smoothstep(p.y, 0.6, 1.12)) * (1 - smoothstep(p.z, -0.2, 0.04)) * (1 + Math.max(0, 0.6 - p.y) * far) })
export const mantle: Make = ({ body }, { dyes: [c] }) => {
  body.add(loft(OUTLINE.mantle, (p, a, t) => {
    const back = Math.pow((1 - Math.cos(a)) / 2, 1.7), drop = t * t
    p.y -= drop * back * 0.26 - drop * (1 - back) * 0.05
    const w = 1 + Math.pow(t, 1.4) * (Math.sin(a * 9 + 0.6 + t * 0.8) * 0.062 + Math.sin(a * 5 + 2) * 0.035) + drop * back * 0.06
    p.x *= w
    p.z *= w
    p.y += drop * Math.sin(a * 7) * 0.008
  }, 64, 5), c, cape(0))
}
export const cloak: Make = ({ body }, { dyes: [c, lining], covered, outline }) => {
  const loose = cape(1.3), way: Finish = covered('slung') ? { ...loose, sway: (p) => loose.sway!(p) * free(p) } : loose
  for (const g of SHELL.cloak(outline)) body.add(g, c, way)
  body.add(loft(OUTLINE.cloak.map(([y, x, z, d]): Ring => [y - 0.004, x, z, d]), cloakFall(0.975), 64, 4, cloakGap), lining, way)
  body.add(new THREE.CylinderGeometry(0.02, 0.022, 0.012, 14).rotateX(Math.PI / 2 - 0.5), BRASS, METAL, [0, 1.165, 0.148])
}
export const waistcoat: Make = ({ body }, { dyes: [c, trim], outline }) => {
  const way: Finish = { ...KNIT, move: 'skirt', layer: 2.4, sway: SKIRT.sway }
  for (const g of SHELL.waistcoat(outline)) body.add(g, c, way)
  const rings = OUTLINE.waistcoat, side = (s: number) => Array.from({ length: 16 }, (_, i): P3 => {
    const t = i / 15, j = t * (rings.length - 1), n = Math.min(rings.length - 2, j | 0), f = j - n, a = s * waistcoatGap(t), k = 1.012
    const at = (q: number) => (rings[n][q] ?? 0) + ((rings[n + 1][q] ?? 0) - (rings[n][q] ?? 0)) * f
    return [Math.sin(a) * at(1) * k, at(0), (Math.cos(a) * at(2) + at(3)) * k]
  })
  both((s) => body.add(cord(side(s), 0.0085, false, 40), trim, way))
  body.add(loft([[0.622, 0.22, 0.194], [0.612, 0.23, 0.204], [0.602, 0.22, 0.194]], undefined, 70, 2, () => waistcoatGap(1)), trim, way)
  for (const y of [1.0, 0.93, 0.86]) {
    body.add(cord([[-0.05, y, 0.156], [0, y - 0.006, 0.172], [0.05, y, 0.156]], 0.0035), DARK, LEATHER)
    body.add(new THREE.CapsuleGeometry(0.007, 0.024, 3, 8).rotateZ(1.3), '#a07a4c', SOLE, [0.012, y - 0.004, 0.176])
  }
}

export const scarf: Make = ({ body, scarf }, { dyes: [c], covered, girth }) => {
  for (const [y, r, tilt, z] of [[1.215, 0.105, 0.16, 0.006], [1.255, 0.096, -0.1, -0.004]]) {
    const g = new THREE.TorusGeometry(r, 0.043, 10, 36).rotateX(Math.PI / 2 + tilt), q = g.attributes.position
    for (let i = 0; i < q.count; i++) {
      const a = Math.atan2(q.getX(i), q.getZ(i)), w = 1 + Math.sin(a * 7 + y * 40) * 0.035
      q.setXYZ(i, q.getX(i) * w, q.getY(i) + Math.sin(a * 4) * 0.007, q.getZ(i) * w)
    }
    g.computeVertexNormals()
    body.add(g, c, KNIT, [0, y, z])
  }
  if (covered('back') && (covered('crown') || !covered('nape'))) return tailAhead(body, c, girth)
  const REST = 0.44, cs = Math.cos(REST), sn = Math.sin(REST), rule = covered('chest') ? SCARF.behindCape : SCARF.behind
  const local = (x: number, y: number, z: number): P3 => { const dy = y - 1.23, dz = z + 0.12; return [x - 0.06, dy * cs + dz * sn, dz * cs - dy * sn] }
  const hang = (x: number, y: number) => local(x, y, -restOver(girth, 0, y, rule))
  tail(scarf, c, hang, [local(0.045, 1.25, -0.115), local(0.052, 1.225, -0.158)], [0.06, 0.07, 0.066, 0.074, 0.07], 0.07, local(0, 1.0, 0), { ...KNIT, move: 'tail', sway: (p) => THREE.MathUtils.clamp(-p.y / 0.4, 0, 1) })
}
const tailAhead = (body: Bolt, c: string, girth: Girth) => {
  const hang = (x: number, y: number): P3 => [x, y, restOver(girth, x, y, SCARF.front)]
  tail(body, c, hang, [[0.05, 1.255, 0.112], [0.044, 1.225, 0.15]], [0.036, 0.03, 0.026, 0.022, 0.024], 0.024, [0, 1.0, 0], { ...KNIT, move: 'hair', layer: 5, sway: () => 1 })
}
function tail(bolt: Bolt, c: string, hang: (x: number, y: number) => P3, start: P3[], xs: number[], end: number, heart: P3, move: Finish) {
  bolt.add(lock([...start, ...[1.16, 1.08, 1.0, 0.92, 0.87].map((y, i) => hang(xs[i], y))], 0.05, 0.013, (t) => 0.72 + t * 0.32, heart, 22), c, move)
  for (let i = -3; i <= 3; i++) {
    const x = end + i * 0.0145, bend = (i % 2) * 0.004
    bolt.add(lock([hang(x, 0.885), hang(x + bend, 0.855), hang(x - bend, 0.826 - (i & 1) * 0.008)], 0.0062, 0.005, () => 1, heart, 2), mix(c, '#000000', 0.1), move)
  }
}
export const kerchief: Make = ({ body }, { dyes: [c, edge], covered, girth }) => {
  body.add(loft([0, 1, 2, 3, 4, 5].map((i): Ring => { const y = 1.245 - i * 0.022, [x, z] = girth(y); return [y, Math.max(0.106, x + 0.022), Math.max(0.102, z + 0.022), -0.004] }), (p, a, t) => {
    const back = Math.max(0, -Math.cos(a)), y = p.y - t * Math.pow(back, 2.2) * 0.17, [x0, z0] = girth(p.y), [x1, z1] = girth(y)
    p.x *= Math.max(1, x1 / x0) * 0.6 + 0.4
    p.z *= Math.max(1, z1 / z0)
    p.y = y + Math.max(0, Math.cos(a)) * t * 0.035
    const w = 1 + Math.sin(a * 9 + t * 3) * 0.02
    p.x *= w
    p.z *= w
  }, 72, 3), (_, t) => (t > 0.84 && t < 0.95 ? edge : c), LINEN)
  const z = Math.max(0.1, girth(1.19)[1]) + (covered('chest') ? 0.034 : 0.022)
  body.add(loft([[0.02, 0.012, 0.012], [0.01, 0.026, 0.02], [-0.012, 0.024, 0.02], [-0.02, 0.01, 0.01]], rib(5, 0.09), 24, 4), c, LINEN, [0, 1.19, z])
  both((s) => body.add(lock([[0, 1.19, z], [s * 0.032, 1.165, z + 0.02], [s * 0.058, 1.105, Math.max(z, girth(1.105)[1]) + 0.03]], 0.026, 0.004, (t) => 0.3 + Math.sin(t * 2.3) * 0.75, [0, 1.19, 0]), (_, t) => (t > 0.8 ? edge : c), LINEN))
}

const SHOULDER_TOP: P3 = [0.1, 1.18, 0]
const PINNED = { turn: -0.5, along: 0, away: 0.3 }, LOOSE = { turn: 0, along: -0.02, away: 0 }
const free = (p: THREE.Vector3) => {
  const strapY = 0.745 + 0.9 * (p.x + 0.3) + 0.49 * (p.z + 0.17)
  return smoothstep(strapY - p.y, 0, 0.3) * smoothstep(Math.hypot(p.x + 0.28, p.y - 0.66, p.z + 0.16), 0.16, 0.36)
}

type Bag = { height: number; low: number; high: number; long: number; away: number; tilt: number; inner: (h: number) => number; tie: P3; width?: number; buckle?: number }
export function sling({ body }: Bolts, { bagOn, pins }: Fit, bag: Bag, color: string) {
  const { turn, along, away } = pins ? PINNED : LOOSE, sin = Math.sin(turn), cos = Math.cos(turn), shells = bagOn(), p = new THREE.Vector3()
  let out = Math.max(away, bag.away)
  for (const g of shells) for (let i = 0; i < g.attributes.position.count; i++) {
    const h = p.fromBufferAttribute(g.attributes.position, i).y - bag.height
    if (h > bag.low - 0.02 && h < bag.high && Math.abs(p.x * sin + p.z * cos - along) < bag.long) out = Math.max(out, p.z * sin - p.x * cos + bag.inner(h) - bag.tilt * h - 0.004)
  }
  const at: P3 = [-out * cos + along * sin, bag.height, out * sin + along * cos], hang = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, bag.tilt)).setPosition(...at)
  const rides: Finish = pins ? { move: 'cape' } : {}
  const ends = [1, -1].map((s) => p.set(bag.tie[0], bag.tie[1], bag.tie[2] * s).applyMatrix4(hang).clone())
  const belt = strap(shells, ends[0], ends[1], bag.width)
  if (bag.buckle) {
    const at = belt.attributes.position, row = (j: number) => { const c = new THREE.Vector3(); for (let k = 0; k < 8; k++) c.add(p.fromBufferAttribute(at, j * 8 + k)); return c.divideScalar(8) }, middle = row(bag.buckle)
    const along = row(bag.buckle + 1).sub(middle).normalize(), aside = p.fromBufferAttribute(at, bag.buckle * 8).sub(middle).normalize(), away = new THREE.Vector3().crossVectors(aside, along)
    if (away.dot(middle) < away.y * 0.95) { away.negate(); aside.negate() }
    const lie = new THREE.Matrix4().makeBasis(aside, along, away).setPosition(middle.addScaledVector(away, 0.005)), wide = bag.width ?? 0.014
    for (const [w, h, x, y] of [[wide * 2 + 0.014, 0.006, 0, 0.016], [wide * 2 + 0.014, 0.006, 0, -0.016], [0.006, 0.038, wide + 0.004, 0], [0.006, 0.038, -wide - 0.004, 0], [0.004, 0.034, 0, 0]]) body.add(box(w, h, 0.006, 0.002, 1).translate(x, y, 0).applyMatrix4(lie), '#b9b4a8', { ...METAL, ...rides })
  }
  body.add(belt, color, { ...LEATHER, ...rides })
  for (const g of shells) g.dispose()
  return (g: THREE.BufferGeometry, c: Paint, f: Finish, where: P3 = [0, 0, 0]) => body.add(g.translate(...where).applyMatrix4(hang), c, { ...f, ...rides })
}
function strap(shells: THREE.BufferGeometry[], front: THREE.Vector3, back: THREE.Vector3, width = 0.014) {
  const low = front.clone().lerp(back, 0.5), ahead = front.clone().sub(back).normalize(), up = new THREE.Vector3(...SHOULDER_TOP).sub(low)
  up.addScaledVector(ahead, -up.dot(ahead)).normalize()
  const aside = new THREE.Vector3().crossVectors(up, ahead), flat = (v: THREE.Vector3): [number, number] => { v.sub(low); return [v.dot(ahead), v.dot(up)] }, off = (v: THREE.Vector3) => aside.dot(v) - aside.dot(low)
  const cut: [number, number][] = [], a = new THREE.Vector3(), b = new THREE.Vector3()
  for (const g of shells) {
    const q = g.attributes.position, idx = g.index!
    for (let i = 0; i < idx.count; i++) {
      a.fromBufferAttribute(q, idx.getX(i))
      b.fromBufferAttribute(q, idx.getX(i % 3 === 2 ? i - 2 : i + 1))
      const da = off(a), db = off(b)
      if (da * db >= 0) continue
      a.lerp(b, da / (da - db))
      cut.push(flat(a))
    }
  }
  const ends = [flat(front.clone()), flat(back.clone())], ring = hull([...cut.filter(([, u]) => u > 0.02), ...ends]), first = ring.indexOf(ends[0]), way = [...ring.slice(first), ...ring.slice(0, first)]
  const taut = (way[1] === ends[1] ? [way[0], ...way.slice(1).reverse()] : way).map((q) => new THREE.Vector2(...q))
  const reach = taut.map((_, i) => taut.slice(1, i + 1).reduce((sum, q, k) => sum + q.distanceTo(taut[k]), 0)), long = reach[reach.length - 1], N = 40
  let path = Array.from({ length: N + 1 }, (_, i) => {
    const d = (i / N) * long, k = Math.max(1, reach.findIndex((r) => r >= d - 1e-6))
    return taut[k - 1].clone().lerp(taut[k], (d - reach[k - 1]) / (reach[k] - reach[k - 1]))
  })
  for (let n = 0; n < 3; n++) path = path.map((q, i) => (i % N ? q.clone().multiplyScalar(2).add(path[i - 1]).add(path[i + 1]).divideScalar(4) : q))
  const middle = new THREE.Vector2(0, long * 0.2)
  return lock(path.map((q, i): P3 => {
    const lift = q.clone().sub(middle).normalize().multiplyScalar(0.009 * Math.min(1, i / 3, (N - i) / 3)).add(q)
    return low.clone().addScaledVector(ahead, lift.x).addScaledVector(up, lift.y).toArray()
  }), width, 0.004, () => 1, [0, 0.95, 0], 60)
}
function hull(points: [number, number][]) {
  const sorted = [...points].sort((m, n) => m[0] - n[0] || m[1] - n[1]), half = (list: [number, number][]) => {
    const out: [number, number][] = []
    for (const q of list) {
      while (out.length > 1 && bend(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop()
      out.push(q)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
const bend = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
export const satchel: Make = (bolts, fit) => {
  const [c] = fit.dyes, hang = sling(bolts, fit, { height: 0.66, low: -0.085, high: 0.085, long: 0.105, away: 0.235, tilt: -0.1, inner: () => 0.0375, tie: [0, 0.075, 0.085] }, mix(c, '#000000', 0.2))
  hang(box(0.075, 0.17, 0.21, 0.03, 3), c, LEATHER)
  hang(box(0.026, 0.1, 0.215, 0.012), mix(c, '#000000', 0.32), LEATHER, [-0.037, 0.04, 0])
  hang(box(0.016, 0.03, 0.03, 0.006), BRASS, METAL, [-0.049, -0.005, 0])
}
export const basket: Make = (bolts, fit) => {
  const [c, cloth] = fit.dyes, weave: Shape = (p, a, t) => { const w = 1 + 0.035 * Math.sign(Math.sin(a * 14)) * Math.sin(t * Math.PI * 9); p.x *= w; p.z *= w }
  const hang = sling(bolts, fit, { height: 0.65, low: -0.078, high: 0.09, long: 0.125, away: 0.265, tilt: 0, inner: (h) => 0.052 + 0.035 * smoothstep(h, -0.07, 0.04), tie: [0, 0.075, 0.115] }, mix(c, '#000000', 0.25))
  hang(loft([[0.075, 0.075, 0.115], [0.03, 0.07, 0.108], [-0.05, 0.058, 0.09], [-0.075, 0.045, 0.072], [-0.078, 0.001, 0.001]], weave, 56, 6), (a, t) => mix(c, Math.sin(a * 14) * Math.sin(t * Math.PI * 9) > 0 ? '#ffffff' : '#000000', 0.1), SOLE)
  hang(cord(Array.from({ length: 16 }, (_, i): P3 => { const a = (i / 16) * Math.PI * 2; return [Math.sin(a) * 0.077, 0.075, Math.cos(a) * 0.117] }), 0.0095, true), mix(c, '#000000', 0.15), SOLE)
  hang(loft([[0.062, 0.066, 0.104], [0.09, 0.07, 0.108], [0.084, 0.083, 0.123], [0.04, 0.087, 0.127]], (p, a, t) => { p.y += Math.sin(a * 5) * 0.012 * t }, 48, 4, (t) => 0.5 - t * 0.1), cloth, LINEN)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = 0.02 + (i % 3) * 0.013, h = 0.11 + (i % 4) * 0.018, tip: P3 = [Math.sin(a) * r * 1.9, h + 0.03, Math.cos(a) * r * 3.2]
    hang(lock([[Math.sin(a) * r * 0.5, 0.04, Math.cos(a) * r], [Math.sin(a) * r, h * 0.8, Math.cos(a) * r * 1.8], tip], i % 3 ? 0.012 : 0.004, 0.003), i % 3 ? '#74824a' : '#8b9a5c', TWILL)
    if (!(i % 3)) for (let k = 0; k < 5; k++) hang(ball(0.0085, 1, 1.3, 1), k % 2 ? '#8d86ab' : '#a49cc0', KNIT, [tip[0], tip[1] - k * 0.011, tip[2] + (k % 2 ? 0.005 : -0.005)])
  }
}
