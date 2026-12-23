import * as THREE from 'three'
import { HAIR, lock, mix, part, skinned, type Finish } from '../cloth'
import type { Make } from '../clothes'
import { scalp } from './head'

const { smoothstep, lerp } = THREE.MathUtils
const HEAD_Y = 1.44, FACE = 0.84, SPLIT = 1.62, HEM = -0.7
const hang = (p: THREE.Vector3) => 1 - smoothstep(p.y, 1.13, 1.37)
const BEHIND: Finish = { weave: -0.16, fuzz: 0.25, move: 'hair', sway: hang }, AHEAD: Finish = { ...BEHIND, layer: 5 }, DRAPED: Finish = { ...BEHIND, layer: 7 }, SLEEK: Finish = { weave: -0.16, fuzz: 0.25 }
const wave = (a: number) => Math.sin(a * 6 + 0.4) * 0.0016 + Math.sin(a * 13 + 1) * 0.0007
const LINES = [0.98, 1.16, 1.44, 1.86, 2.3, 2.52, 2.98]
const sheen = (c: string) => (a: number, f: number) => {
  const turn = Math.abs(a > Math.PI ? a - Math.PI * 2 : a), line = LINES.reduce((n, l) => Math.max(n, 1 - Math.abs(turn - l) / 0.05), 0) * smoothstep(f, 0.25, 0.7)
  const lit = Math.exp(-(((f - 0.92 - 0.04 * Math.sin(turn * 5)) / 0.17) ** 2)) * 0.13
  return mix(mix(c, '#ffd3ea', Math.round(lit * 160) / 160), '#1c0a1e', Math.round((line * 0.2 + smoothstep(f, 1.5, 4) * 0.08) * 50) / 50)
}

export const longHair: Make = ({ head, body }, { dyes: [c], covered, girth }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, r = flat ? (covered('nape') ? 0.164 : 0.168) : 0.176
  const paint = sheen(c), CROWN = 9, SIDE = 5, rows = CROWN + SIDE + (hood ? 0 : 11), over = (a: number, f: number, out: number) => { const p = scalp(a, f, out); p[1] += HEAD_Y; return p }
  const lie = (x: number, y: number, least: number) => { const [rx, rz] = girth(y); return Math.max(0.082, rz * Math.sqrt(Math.max(least, 1 - (x / rx) ** 2))) }
  const behind = (x: number, y: number) => { let z = covered('throat') ? 0.15 : 0.118; for (let h = 1.2; h >= y; h -= 0.04) z = Math.max(z, lie(x, h, 0)); return -z - 0.024 }
  const front = (x: number, y: number) => Math.max(covered('throat') ? lerp(0.12, 0.152, smoothstep(y, 0.98, 1.14)) : 0.098, lie(x, y, 0.1)) + (covered('chest') ? 0.034 : 0.02)
  const FRONT = 11, BACK = 42, cols = FRONT * 2 + BACK + 2
  const turnAt = (k: number) => (k <= FRONT ? lerp(FACE, SPLIT, k / FRONT) : k >= cols - FRONT ? lerp(-SPLIT, -FACE, (k - cols + FRONT) / FRONT) : lerp(SPLIT + 0.03, Math.PI * 2 - SPLIT - 0.03, (k - FRONT - 1) / BACK))
  const fAt = (t: number) => { const down = t * rows; return down <= CROWN ? (down / CROWN) * 1.66 : 1.66 + ((down - CROWN) / (rows - CROWN)) * 2.4 }
  const sheet = skinned(cols, rows, false, (u, t, v) => {
    const k = Math.round(u * cols), raw = turnAt(k), turn = raw > Math.PI ? raw - Math.PI * 2 : raw, s = Math.sign(turn) || 1, w = Math.abs(turn), ahead = k <= FRONT || k >= cols - FRONT, down = Math.round(t * rows)
    const rim = Math.pow(1 - smoothstep(w, FACE, FACE + 0.16), 2), out = r + (flat ? 0.009 * (1 - smoothstep(w, 1.2, 1.7)) : 0) + wave(w) - rim * 0.004 * (hood ? 0.4 : 1)
    if (down <= CROWN) { v.set(...over(turn, lerp(0, 1.66, down / CROWN), out + 0.0015 * Math.min(1, down / 3))); return }
    const top = over(turn, 1.66, out), low = HEAD_Y + (hood ? (ahead ? -0.11 : -0.07) : -0.262), i = Math.min(1, (down - CROWN) / SIDE), j = Math.max(0, down - CROWN - SIDE) / 11
    const side = (Math.PI - w) / (Math.PI - SPLIT), across = ahead ? (w - FACE) / (SPLIT - FACE) : 0, end = HEAD_Y + (ahead ? -0.56 + 0.03 * across + 0.006 * Math.sin(across * 9) : HEM + 0.03 * side * side + 0.007 * Math.sin(w * 7)), y = j > 0 ? lerp(low, end, j) : lerp(top[1], low, i)
    if (hood) { v.set(top[0], y, top[2]); return }
    const near = Math.exp(-(((w - SPLIT) / 0.5) ** 2)), fall = 1 - smoothstep(y - HEAD_Y, lerp(-0.33, -0.345, near), lerp(-0.08, -0.25, near))
    const x = s * (ahead ? lerp(0.072, covered('chest') ? 0.142 : 0.156, across) * (1 - 0.08 * j) : Math.sin(side * Math.PI / 2) * lerp(0.152, 0.142, j))
    const z = ahead ? front(x, y) + wave(w) * 2 - rim * 0.006 - 0.006 * across ** 4 : behind(x, y) - wave(w) * 2 - Math.cos(side * Math.PI / 2) * 0.026 * Math.sin(Math.min(1, 0.3 + j) * Math.PI * 0.6)
    v.set(lerp(top[0], x, fall), y, lerp(top[2] * lerp(1, 0.85, near * i), z, fall))
  })
  const seam = (k: number, row: number) => row >= CROWN + SIDE && (k === FRONT || k === cols - FRONT - 1), tone = (a: number, t: number) => paint(turnAt(Math.round((a / (Math.PI * 2)) * cols)), fAt(t)), isAhead = (k: number) => k <= FRONT || k >= cols - FRONT - 1
  body.add(part(sheet, cols, (k, row) => !isAhead(k) && !seam(k, row)), tone, BEHIND)
  body.add(part(sheet, cols, (k, row) => isAhead(k) && !seam(k, row)), tone, covered('chest') ? DRAPED : AHEAD)
  if (!hood) body.add(skinned(16, 9, false, (u, t, v) => {
    const q = u * 2 - 1, y = lerp(HEAD_Y - 0.36, HEAD_Y + HEM + 0.012, t), x = Math.sin(q * Math.PI / 2) * lerp(0.136, 0.134, t), round = Math.sqrt(Math.max(0, 1 - q * q))
    v.set(x, y, behind(x, y) + round * 0.056 * Math.min(1, t * 5) * (1 - 0.6 * t * t))
  }), mix(c, '#1c0a1e', 0.3), BEHIND)

  const CUTS = [-0.66, -0.58, -0.27, 0.21, 0.29, 0.62], reach = 1.06, hem = flat ? 1.29 : 1.27, wideCut = 0.02
  const angles = [...Array.from({ length: 29 }, (_, i) => lerp(-reach, reach, i / 28)).filter((a) => CUTS.every((q) => Math.abs(a - q) > wideCut * 1.6)), ...CUTS.flatMap((q) => [q - wideCut, q - wideCut * 0.45, q, q + wideCut * 0.45, q + wideCut])].sort((a, b) => a - b), n = angles.length - 1
  const cut = (a: number) => CUTS.reduce((m, q, i) => Math.max(m, Math.max(0, 1 - Math.abs(a - q) / wideCut) * [0.14, 0.09, 0.16, 0.15, 0.1, 0.13][i]), 0)
  head.add(skinned(n, 11, false, (u, t, v) => {
    const a = angles[Math.round(u * n)], k = Math.min(1, t / 0.9), near = 1 - smoothstep(Math.abs(a), FACE - 0.08, reach), dip = CUTS.reduce((m, q) => Math.max(m, 1 - Math.abs(a - q) / 0.07), 0)
    const out = r - 0.006 * (1 - near) + wave(a) * Math.min(1, k * 3) * 0.6 + near * 0.008 * Math.sin(k * 2.7) - 0.0022 * dip * dip * smoothstep(k, 0.5, 0.95)
    v.set(...scalp(a, lerp(-0.16, hem - cut(a) - 0.02 * Math.abs(a) ** 3, k), out - (t > 0.95 ? 0.01 : 0) - 0.018 * (1 - smoothstep(k, 0, 0.32))))
  }), (a, t) => { const g = angles[Math.round((a / (Math.PI * 2)) * n)], dip = CUTS.reduce((m, q) => Math.max(m, 1 - Math.abs(g - q) / 0.035), 0); return mix(paint(0.5, t * 1.4 - 0.16), '#1c0a1e', Math.round(dip * smoothstep(t, 0.35, 0.8) * 20) / 90) }, SLEEK)
}

type Tip = [from: number, tip: number, notch: number, drift: number, flick: number]
const mirror = (half: Tip[], end: number): Tip[] => [...half, ...half.map((h, i): Tip => [Math.PI * 2 - (half[i + 1]?.[0] ?? end) + (i < half.length - 1 ? 0.05 * Math.sin(i * 5) : 0), h[1] + 0.05 * Math.sin(i * 7 + 2), (half[i + 1]?.[2] ?? h[2]) + 0.03 * Math.sin(i * 3), -h[3], h[4] * (1 + 0.4 * Math.sin(i * 4)) ]).reverse()]
const LOW: Tip[] = [
  [-0.17, 1.5, 0.94, 0.03, 0.006], [0.17, 1.36, 0.96, 0.12, 0.012], [0.42, 1.42, 1.13, 0.08, 0.012], [0.68, 1.5, 1.2, 0.05, 0.012],
  ...mirror([[0.94, 1.74, 1.42, 0.05, 0.016], [1.18, 1.86, 1.56, 0.1, 0.028], [1.44, 1.9, 1.62, 0.12, 0.034], [1.7, 2.06, 1.72, 0.12, 0.028], [1.98, 2.24, 1.9, 0.08, 0.018], [2.28, 2.4, 2.08, 0.06, 0.012], [2.58, 2.5, 2.2, 0.02, 0.01], [2.87, 2.54, 2.24, -0.04, 0.01]], Math.PI),
  [Math.PI * 2 - 0.94, 1.5, 1.38, -0.05, 0.012], [Math.PI * 2 - 0.68, 1.4, 1.2, -0.09, 0.012], [Math.PI * 2 - 0.42, 1.33, 1.15, -0.13, 0.012],
]
const HIGH: Tip[] = [
  [-0.2, 0.86, 0.5, 0.04, 0.012], [0.2, 0.98, 0.52, 0.16, 0.016], [0.62, 1.16, 0.66, 0.2, 0.024],
  ...mirror([[1.02, 1.34, 0.8, 0.16, 0.034], [1.42, 1.42, 0.92, 0.18, 0.034], [1.84, 1.5, 0.98, 0.12, 0.032], [2.26, 1.62, 1.06, 0.1, 0.03], [2.7, 1.68, 1.12, -0.08, 0.028]], Math.PI),
  [Math.PI * 2 - 1.02, 1.2, 0.8, -0.18, 0.026], [Math.PI * 2 - 0.62, 0.95, 0.62, -0.2, 0.016],
]
const EACH = 8
const tuft = (tips: Tip[], u: number) => {
  const k = Math.round(u * tips.length * EACH), i = Math.floor(k / EACH) % tips.length, s = (k % EACH) / EACH, [from, tip, notch, drift, flick] = tips[i], next = tips[(i + 1) % tips.length], to = i === tips.length - 1 ? next[0] + Math.PI * 2 : next[0]
  const q = Math.pow(1 - Math.abs(s * 2 - 1), 1.3)
  return { i, a: lerp(from, to, s), q, end: lerp(s < 0.5 ? notch : next[2], tip, q), drift: drift * q, flick: flick * q, round: Math.sin(s * Math.PI) }
}
const point = (t: number) => Math.min(1, 0.55 + t * 1.6) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.75)
export const tousled: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, r = flat ? 0.17 : hood ? 0.168 : 0.165, night = mix(c, '#140b10', 0.88)
  const mass = (tips: Tip[], start: number, r: number, rows: number, dark: boolean) => {
    const reach = (q: number, end: number, t: number) => lerp(start, end, Math.min(1, t * (rows / (rows - 1)))) - (t > 0.99 ? 0.05 + 0.05 * q : 0)
    head.add(skinned(tips.length * EACH, rows, true, (u, t, v) => {
      const { a, q, end, drift, flick, round } = tuft(tips, u), k = Math.min(1, t * (rows / (rows - 1))), f = reach(q, end, t), body = smoothstep(f, 0.2, 1) * (hood || flat ? 0 : 0.006) + (dark && !hood ? 0.011 * Math.exp(-((f / 0.75) ** 2)) : 0)
      v.set(...scalp(a + drift * k * k, f, r + body + (round - 0.35) * 0.0075 * smoothstep(k, 0.1, 0.75) + (hood || flat ? 0 : flick * k * k * k) - (t > 0.99 ? 0.009 : 0)))
    }), (a, t) => {
      const { i, q, end } = tuft(tips, a / (Math.PI * 2)), f = reach(q, end, t), ink = dark ? 1 - smoothstep(f, 0.3 + (i === 0 ? 0.85 : 0.42) * q, 0.48 + (i === 0 ? 0.9 : 0.56) * q)  : i === 0 ? 1 - smoothstep(f, 0.55 + 0.5 * q, 0.85 + 0.45 * q) : 0, shade = 0.16 * (1 - q) * smoothstep(t, 0.2, 0.7)
      return mix(mix(mix(c, '#ffb27a', Math.round(100 * Math.exp(-(((f - 0.98) / 0.16) ** 2)) * q * 0.16 + (i % 3) * 2) / 100), '#2a0c0c', Math.round(shade * 50) / 50), night, Math.round(ink * 20) / 20)
    }, { weave: -0.18, fuzz: 0.3 })
  }
  mass(LOW, flat ? 0.6 : 0.3, r, 9, false)
  if (!flat) mass(HIGH, 0, r + 0.005, 10, true)
  if (!flat && !hood) for (const s of [-1, 1]) head.add(lock([[s * 0.006, 0.166, 0.024], [s * 0.022, 0.193, 0.046], [s * 0.046, 0.194, 0.074], [s * 0.064, 0.175, 0.098]], 0.0105, 0.006, point, [0, 0.08, 0], 7, 6), night, HAIR)
}
