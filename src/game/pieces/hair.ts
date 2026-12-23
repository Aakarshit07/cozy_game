import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { HAIR, lock, mix, skinned, type Finish } from '../cloth'
import type { Make } from '../clothes'
import { hairline, scalp } from './head'

const { smoothstep, lerp } = THREE.MathUtils
const HEAD_Y = 1.44, FACE = 0.84, PART = 1.02, HEM = -0.7
const hang = (p: THREE.Vector3) => 1 - smoothstep(p.y, 1.13, 1.37)
const BEHIND: Finish = { ...HAIR, move: 'hair', sway: hang }, AHEAD: Finish = { ...BEHIND, layer: 5 }, DRAPED: Finish = { ...BEHIND, layer: 7 }
const grain = (a: number) => Math.sin(a * 17) * 0.0022 + Math.sin(a * 41 + 1) * 0.0009
const band = (f: number) => Math.exp(-(((f - 0.84) / 0.2) ** 2))
const sheen = (c: string) => (a: number, t: number, f = 0) => {
  const lit = Math.round(band(f) * 9) / 9 * 0.15
  const dark = Math.sin(a * 17) < -0.55 ? 0.16 : Math.sin(a * 41 + 1) > 0.75 ? -0.09 : 0
  return dark < 0 || lit > 0 ? mix(c, '#ffd9f4', Math.max(0, lit - dark)) : mix(c, '#120820', dark + Math.round(t * 5) * 0.012)
}

export const longHair: Make = ({ head, body }, { dyes: [c], covered, girth }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, r = flat ? (covered('nape') ? 0.164 : 0.168) : 0.177
  const paint = sheen(c), crown = 9, fall = hood ? 1 : 15, rows = crown + fall
  const lie = (x: number, y: number) => { const [rx, rz] = girth(y); return Math.max(0.082, rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))) }
  const behind = (x: number, y: number) => { let z = covered('throat') ? 0.15 : 0.118; for (let h = 1.2; h >= y; h -= 0.04) z = Math.max(z, lie(x, h)); return -z - 0.024 }
  const front = (x: number, y: number) => { const [rx, rz] = girth(y); return Math.max(covered('throat') ? lerp(0.12, 0.152, smoothstep(y, 0.98, 1.14)) : 0.098, rz * Math.sqrt(Math.max(0.1, 1 - (x / rx) ** 2))) + 0.02 }
  const over = (a: number, f: number, out: number) => { const p = scalp(a, f, out); p[1] += HEAD_Y; return p }
  const fallen = (y: number) => 1 - smoothstep(y, -0.32, -0.15)
  body.add(skinned(64, rows, false, (u, t, v) => {
    const a = lerp(PART, Math.PI * 2 - PART, u), turn = a > Math.PI ? a - Math.PI * 2 : a, down = t * rows, side = (Math.PI - Math.abs(turn)) / (Math.PI - PART)
    if (down <= crown) { v.set(...over(a, lerp(0, 1.66, down / crown), r + 0.0015 + grain(a) * Math.min(1, down / 3))); return }
    const k = (down - crown) / fall, top = over(a, 1.66, r + grain(a)), y = hood ? top[1] - 0.05 : lerp(top[1], HEAD_Y + HEM + 0.012 * Math.sin(a * 9) + 0.03 * side * side, k), w = fallen(y - HEAD_Y)
    const x = Math.sign(turn) * Math.sin(side * Math.PI / 2) * lerp(0.15, 0.14, k), z = behind(x, y) - grain(a) * 2.2 - Math.cos(side * Math.PI / 2) * 0.012
    v.set(lerp(top[0], x, w), y, lerp(top[2], z, w))
  }), (a, t) => paint(a, t, Math.min(9, (t * rows) / crown) * 1.66), BEHIND)

  for (const s of [-1, 1]) body.add(skinned(16, 20, false, (u, t, v) => {
    const a = lerp(FACE, 1.72, u), edge = Math.pow(Math.abs(u * 2 - 1), 6) * 0.011, out = r + (flat ? 0.007 : 0.004) + grain(a * 1.3) * 1.4 - edge - 0.018 * (1 - smoothstep(t, 0, 0.13)), down = t * 20
    if (down <= 6) { v.set(...over(s * a, lerp(0.4, 1.6, down / 6), out)); return }
    const k = (down - 6) / 14, top = over(s * a, 1.6, out), y = lerp(top[1], HEAD_Y - (hood ? 0.11 : 0.56) + 0.05 * u + 0.008 * Math.sin(u * 14), k), w = fallen(y - HEAD_Y) * (hood ? 0 : 1), x = s * lerp(0.07, 0.152, u) * (1 - 0.1 * k)
    v.set(lerp(top[0], x, w), y, lerp(top[2], front(x, y) + grain(a * 1.3) * 2 - edge, w))
  }), (a, t) => paint(a * 1.3, t * 0.6, 0.4 + t * 4), covered('chest') ? DRAPED : AHEAD)

  const reach = 1.12, hem = flat ? 1.29 : 1.27, clump = (a: number) => Math.abs(Math.sin(a * 5.2 + 0.3))
  head.add(skinned(64, 9, false, (u, t, v) => {
    const a = lerp(-reach, reach, u), k = Math.min(1, t / 0.88), tuck = t > 0.88 ? 1 : 0, near = 1 - smoothstep(Math.abs(a), FACE - 0.1, reach), edge = hem - 0.075 * Math.pow(1 - clump(a), 6)
    const out = r - 0.004 * (1 - near) + grain(a) * Math.min(1, k * 3) + near * (0.013 * Math.sin(k * 1.9) - 0.007 * Math.pow(1 - clump(a), 3) * k)
    v.set(...scalp(a, lerp(-0.16, edge, k), out - tuck * 0.011 - 0.004 * Math.max(0, 1 - k * 5)))
  }), (a, t) => paint(a + (Math.pow(1 - clump((a / Math.PI - 1) * reach), 4) > 0.3 && t > 0.4 ? 10 : 0), t * 0.4, t * 1.62 - 0.16), HAIR)
}

const spike = (t: number) => Math.min(1, 0.55 + t * 1.6) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.75)
export const tousled: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, r = flat ? 0.166 : 0.167, night = mix(c, '#140b10', 0.88), edge = hairline(0.98, 1.5, 2.3)
  const root = (from: number, to: number) => (a: number, t: number) => mix(mix(c, night, Math.round(9 * (1 - smoothstep(t, from, to))) / 9), Math.sin(a * 13) > 0.3 ? '#ffb070' : '#3a0a10', 0.07)
  head.add(skinned(54, 8, true, (u, t, v) => { const a = u * Math.PI * 2; v.set(...scalp(a, 0.02 + (edge(a) - 0.02) * t, (r + Math.sin(a * 18) * 0.002) * (1 - 0.08 * Math.pow(t, 6)))) }), root(0.1, 0.55), HAIR)
  type Tuft = { a: number; f: number; long: number; drift: number; lift: number; width: number }
  const sew = (list: Tuft[], from: number, to: number) => list.length && head.add(mergeGeometries(list.map(({ a, f, long, drift, lift, width }) => {
    const flick = hood || flat ? Math.min(lift, 0.004) : lift
    return lock([scalp(a, f, r - 0.003), scalp(a + drift * 0.3, f + long * 0.38, r + 0.01 + flick * 0.4), scalp(a + drift * 0.7, f + long * 0.76, r + 0.009 + flick * 0.75), scalp(a + drift, f + long, r + flick)], width, 0.0115, spike, undefined, 6, 7)
  })), root(from, to), HAIR)
  const ring = (n: number, from: number, make: (a: number, i: number, way: number) => Tuft) => Array.from({ length: n }, (_, i) => { const a = from + (i / (n - 1)) * (Math.PI - from) * 2; return make(a, i, Math.sin(a) > 0 ? -1 : 1) })
  const any = (i: number, n: number) => ((i * 7 + 3) % n) / (n - 1)
  sew(ring(17, 1.1, (a, i, way) => ({ a, f: 1.2 + any(i, 3) * 0.12, long: lerp(0.62, 1.2, (1 - Math.cos(a)) / 2) + any(i, 4) * 0.16, drift: way * lerp(-0.12, 0.3, any(i, 5)), lift: 0.004 + any(i, 4) * 0.02, width: 0.027 + any(i, 3) * 0.008 })), -0.4, 0.05)
  if (!flat) {
    sew(ring(17, 0.9, (a, i, way) => ({ a, f: 0.72 + any(i, 4) * 0.2, long: 0.72 + any(i, 5) * 0.28, drift: way * lerp(-0.35, 0.3, any(i, 4)), lift: 0.012 + any(i, 5) * 0.028, width: 0.025 + any(i, 3) * 0.008 })), -0.4, 0.15)
    sew(ring(13, 0.6, (a, i, way) => ({ a, f: 0.12 + any(i, 3) * 0.12, long: 0.75 + any(i, 5) * 0.3, drift: way * lerp(-0.4, 0.45, any(i, 4)), lift: 0.012 + any(i, 4) * 0.024, width: 0.027 })), 0.3, 0.85)
  }
  const start = flat ? 0.9 : 0.3
  sew([[-1.02, -0.2, 1.5, 0.02], [-0.86, 0.04, 1.36, 0.028], [-0.68, 0.06, 1.3, 0.027], [-0.52, -0.1, 1.4, 0.026], [-0.34, 0.04, 1.27, 0.028], [-0.2, -0.06, 1.38, 0.026], [-0.05, -0.06, 1.24, 0.03], [0.07, 0.02, 1.36, 0.027], [0.2, 0.1, 1.26, 0.028], [0.32, 0.14, 1.42, 0.023], [0.5, 0.02, 1.28, 0.027], [0.68, -0.04, 1.33, 0.027], [0.84, 0.02, 1.4, 0.027], [1.0, 0.16, 1.5, 0.021]]
    .map(([a, drift, end, width]) => ({ a: a * 0.8, f: start, long: end - start, drift: a * 0.2 + drift, lift: flat ? 0.004 : 0.016, width })), flat ? -0.4 : 0.25, flat ? 0.05 : 0.72)
  if (!flat && !hood) for (const s of [-1, 1]) head.add(lock([[s * 0.008, 0.165, 0.02], [s * 0.026, 0.2, 0.05], [s * 0.054, 0.202, 0.086], [s * 0.074, 0.176, 0.114]], 0.009, 0.006, spike, [0, 0.08, 0], 7, 6), night, HAIR)
}
