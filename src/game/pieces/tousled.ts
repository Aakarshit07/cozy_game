import * as THREE from 'three'
import { lock, mix, skinned, type Finish, type P3 } from '../cloth'
import type { Make } from '../clothes'
import { scalp } from './head'

const { smoothstep, lerp } = THREE.MathUtils
const SHADED: Finish = { weave: 0, fuzz: 0.25, dome: 0.78 }
const ROOT = '#2b1216', DEEP = '#4a1310', WARM = '#f2845a'
const CROWN = { a: 0.35, f: 0.1 }
const ROWS = 12
const across = ({ wide, dark }: Lock) => (wide < 0.022 ? 3 : dark ? 10 : 6)
const wave = (i: number, n: number) => Math.sin(i * n + n * 1.7)
const fine = (k: number) => Math.round(k * 50) / 50

type Layer = { name: string; from: number; to: number; count: number; root: number; tip: [number, number, number]; wide: number; out: number; flick: number; dark: number; vary: number }
const LAYERS: Layer[] = [
  { name: 'nape', from: 2.0, to: 4.28, count: 9, root: 1.15, tip: [1.98, 2.1, 1.98], wide: 0.034, out: 0.002, flick: 0.004, dark: 0, vary: 0.07 },
  { name: 'under', from: 1.0, to: 5.28, count: 15, root: 0.55, tip: [1.72, 1.92, 1.72], wide: 0.038, out: 0.009, flick: 0.014, dark: 0, vary: 0.09 },
  { name: 'middle', from: 0.95, to: 5.33, count: 15, root: 0.12, tip: [1.56, 1.86, 1.56], wide: 0.044, out: 0.015, flick: 0.042, dark: 1, vary: 0.08 },
  { name: 'fringe under', from: -1.0, to: 1.0, count: 8, root: 0.12, tip: [1.66, 1.6, 1.66], wide: 0.03, out: 0.012, flick: 0, dark: 1, vary: 0.06 },
  { name: 'fringe', from: -1.08, to: 1.08, count: 7, root: 0.03, tip: [1.72, 1.72, 1.72], wide: 0.043, out: 0.02, flick: 0.004, dark: 1, vary: 0.11 },
  { name: 'top', from: 1.15, to: 5.13, count: 11, root: 0.03, tip: [1.3, 1.68, 1.3], wide: 0.05, out: 0.021, flick: 0.036, dark: 1, vary: 0.13 },
]
const TUFTS: P3[][] = [
  [[0.0, 0.18, 0.02], [0.022, 0.224, 0.03], [0.064, 0.242, 0.042], [0.112, 0.23, 0.055]],
  [[0.0, 0.18, 0.02], [-0.02, 0.22, 0.03], [-0.058, 0.236, 0.044], [-0.1, 0.222, 0.06]],
]

const RAYS = [[0.02, 0.62, 0.3], [0.52, 0.3, 0.2], [-0.5, 0.36, 0.2], [1.02, 0.34, 0.2], [-1.0, 0.28, 0.2], [1.6, 0.26, 0.22], [-1.6, 0.32, 0.22], [2.25, 0.28, 0.24], [-2.3, 0.26, 0.24], [3.1, 0.32, 0.26]]
const rooted = (turn: number) => 0.36 + Math.max(...RAYS.map(([a, long, wide]) => long * Math.max(0, 1 - Math.abs(Math.atan2(Math.sin(turn - a), Math.cos(turn - a))) / wide)))

type Lock = { a: number; root: number; tip: number; wide: number; out: number; flick: number; dark: number; sweep: number; seed: number }
export function locks(): Lock[] {
  return LAYERS.flatMap((l, n) => Array.from({ length: l.count }, (_, i): Lock[] => {
    const s = l.count > 1 ? i / (l.count - 1) : 0.5, seed = n * 31 + i, size = 1 + 0.26 * wave(seed, 2.3), step = (l.to - l.from) / l.count
    const mid = s < 0.5 ? lerp(l.tip[0], l.tip[1], s * 2) : lerp(l.tip[1], l.tip[2], s * 2 - 1)
    const a = lerp(l.from, l.to, s) + 0.24 * step * wave(seed, 1.9), tip = mid + l.vary * wave(seed, 3.1), sweep = 0.1 * wave(seed, 1.3) + 0.12
    const main = { a, root: l.root, tip, wide: l.wide * size, out: l.out, flick: l.flick * (0.7 + 0.5 * wave(seed, 2.7)), dark: l.dark, sweep, seed }
    const side = wave(seed, 5.1) > 0 ? 1 : -1
    return [main, { ...main, a: a + side * step * 0.3, root: Math.max(l.root, 0.5), tip: tip - 0.12 + 0.06 * wave(seed, 2.9), wide: l.wide * 0.4, out: l.out + 0.005, flick: main.flick * 1.25 + 0.003, dark: 0, sweep: sweep + side * 0.13, seed: seed + 0.5 }]
  }).flat())
}
const PLACED = locks()

const width = (t: number) => Math.min(1, 0.5 + t * 1.5) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.85)

const reach = ({ wide }: Lock, r: number, f: number, t: number) => (wide * width(t)) / (r * Math.max(0.3, Math.sin(f)))
function sheet(l: Lock, r: number, from: number, loose: number) {
  const { a, root, tip, wide, out, flick, sweep, seed } = l, first = Math.max(root, from), cols = across(l)
  return skinned(cols, ROWS, false, (u, t, v) => {
    const q = u * 2 - 1, f = lerp(first, tip, t), half = reach(l, r, f, t)
    const turn = a + sweep * t * t * loose + q * half, round = 1 - q * q, ridge = Math.sin((q + wave(seed, 1.1)) * 7.5) * 0.0022 * smoothstep(t, 0.15, 0.5) * round
    const lift = loose * (0.02 * Math.sin(Math.PI * Math.min(1, f / 1.8)) + 0.017 * (1 - smoothstep(f, 0.1, 1.1))), free = flick * loose * t ** 3
    const crown = 1 - smoothstep(f, 0, 0.55), p = scalp(turn, f, r + out * lerp(0.35, 1, loose) * smoothstep(t, -0.1, 0.45) + lift + free + (wide * 0.3 * width(t) + 0.002) * round - 0.004 + ridge)
    v.set(p[0] + Math.sin(CROWN.a) * CROWN.f * r * crown, p[1], p[2] + Math.cos(CROWN.a) * CROWN.f * r * crown)
  })
}

export const tousled: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, tight = flat || hood, r = flat ? 0.16 : 0.164, from = flat ? 0.55 : 0, loose = tight ? 0.12 : 1
  const roots = mix(c, ROOT, 0.92), shade = mix(c, DEEP, 0.55)
  const tone = (l: Lock) => (uv: number, t: number) => {
    const { a, root, tip, dark, seed, out, sweep } = l
    const q = uv / Math.PI - 1, f = lerp(Math.max(root, from), tip, t), turn = a + sweep * t * t * loose + q * reach(l, r, f, t), strand = wave(Math.round((q + 1) * across(l) / 2) + seed * 3, 2.2)
    const base = mix(c, shade, fine(THREE.MathUtils.clamp(0.44 - out * 14 + 0.34 * strand * smoothstep(f, 0.3, 0.8) + 0.05 * wave(seed, 3.7), 0, 1)))
    const shine = Math.exp(-(((f - 0.98 - 0.05 * Math.sin(turn * 5)) / 0.15) ** 2)) * (0.5 + 0.5 * strand) * smoothstep(out, 0.012, 0.024)
    const lit = mix(base, WARM, fine(0.5 * shine + 0.06 * smoothstep(t, 0.6, 1) + 0.05 * Math.max(0, strand)))
    return dark ? mix(lit, roots, fine(1 - smoothstep(f, rooted(turn) - 0.13, rooted(turn) + 0.1))) : lit
  }
  head.add(skinned(48, 9, true, (u, t, v) => {
    const a = u * Math.PI * 2, back = Math.max(0, -Math.cos(a))
    v.set(...scalp(a, lerp(from, 1.2 + 0.72 * Math.sqrt(back) + 0.22 * Math.abs(Math.sin(a)), t), r - 0.003 - 0.004 * t))
  }), (_, t) => mix(shade, roots, fine(1 - smoothstep(t, 0.2, 0.45))), SHADED)
  for (const l of PLACED) if (!flat || l.tip > 1.35) head.add(sheet(l, r, from, loose), tone(l), SHADED)
  if (tight) return
  for (const path of TUFTS) head.add(lock(path, 0.011, 0.0055, (t) => Math.min(1, 0.5 + t * 2) * Math.pow(1 - t, 0.6), [0, 0.06, 0], 10, 6), roots, SHADED)
}
