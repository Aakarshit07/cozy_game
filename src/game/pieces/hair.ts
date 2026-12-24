import * as THREE from 'three'
import { lock, mix, part, skinned, type Finish, type P3 } from '../cloth'
import type { Make } from '../clothes'
import { HEAD_Y } from '../faces'
import { HAIR as HAIR_LIES, restOver } from '../layers'
import { scalp } from './head'

const { smoothstep, lerp } = THREE.MathUtils
const HEM = -0.7, DEPTH = 0.085, MIDDLE: P3 = [0, 0, -0.012]
const hang = (p: THREE.Vector3) => 1 - smoothstep(p.y, 1.13, 1.37)
const SOFT: Finish = { weave: -0.14, fuzz: 0.32 }, BEHIND: Finish = { ...SOFT, move: 'hair', sway: hang }, AHEAD: Finish = { ...BEHIND, layer: 5 }, DRAPED: Finish = { ...BEHIND, layer: 7 }, LINING: Finish = { ...BEHIND, layer: 2 }
const step = (k: number, n = 40) => Math.round(k * n) / n
const wobble = (i: number, n: number) => Math.sin(i * n + n)

type Strand = { a: number; from: number; to: number; turn?: number; wide: number; thick?: number; lift?: number; flick?: number }
const pointed = (t: number) => Math.min(1, 0.16 + t * 2.6) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.8)
const slim = (t: number) => Math.min(1, 0.3 + t * 2.4) * Math.pow(Math.max(0, 1 - t * t), 0.75)
const blunt = (t: number) => Math.min(1, 0.36 + t * 1.15) * Math.pow(Math.max(0, 1 - Math.max(0, (t - 0.88) / 0.12) ** 3), 0.5)
const late = (t: number) => 1 - Math.pow(1 - t, 1.9)
const combed = ({ a, from, to, turn = 0, wide, thick = wide * 0.42, lift = 0, flick = 0 }: Strand, r: number, shape: (t: number) => number, rows = 8, cols = 7, pace?: (t: number) => number) =>
  lock(Array.from({ length: 6 }, (_, i): P3 => { const t = i / 5; return scalp(a + turn * t * t, lerp(from, to, t), r + lift * Math.sin(Math.PI * Math.min(1, t * 1.15)) + flick * t * t * t - 0.012 * Math.pow(1 - t, 5)) }), wide, thick, shape, MIDDLE, rows, cols, pace)

const STYLE = { n: 9, wide: 0.0295, thick: 0.012, relief: 0.0105, frame: 0.025 }
const DEEP = '#22103a', GLOW = '#f0b4e4'
const silk = (c: string, dark: string, light: string, i: number) => (a: number, t: number) => {
  const edge = Math.pow(Math.abs(Math.cos(a)), 3), ring = Math.exp(-(((t - 0.5 - 0.05 * wobble(i, 3)) / 0.16) ** 2)) * Math.max(0, Math.sin(a))
  return mix(mix(c, light, step(0.05 + ring * 0.2 + 0.05 * (i % 3) + 0.08 * t)), dark, step(edge * 0.34 + 0.22 * (1 - smoothstep(t, 0, 0.45))))
}

const EACH = 7, FORE = [0.84, 1.13, 1.62], REAR = [1.65, 1.92, 2.4, 2.66, 3.06, 3.3, 3.84, 4.2, Math.PI * 2 - 1.65], SHALLOW = 0.45
export const longHair: Make = ({ head, body }, { dyes: [c], covered, over, grow }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, r = flat ? (covered('nape') ? 0.164 : 0.168) : 0.176, FACE = FORE[0], SPLIT = FORE[2], relief = STYLE.relief * (flat || hood ? 0.5 : 1)
  const CROWN = 9, SIDE = 5, FALL = hood ? 0 : 12, rows = CROWN + SIDE + FALL, FRONT = (FORE.length - 1) * EACH, BACK = (REAR.length - 1) * EACH, cols = FRONT * 2 + BACK + 2
  const among = (cuts: number[], k: number, first: number) => { const i = Math.min(cuts.length - 2, Math.floor(k / EACH)), s = k / EACH - i; return { i: first + i, turn: lerp(cuts[i], cuts[i + 1], s), full: lerp(Math.pow(Math.sin(Math.PI * Math.pow(s, 0.78)), 0.75), 1, (0.5 + 0.5 * wobble(Math.round(s) + i + first, 2.6)) * SHALLOW) } }
  const at = (k: number) => {
    if (k <= FRONT) return among(FORE, k, 0)
    if (k >= cols - FRONT) { const q = among(FORE, cols - k, 20); return { ...q, turn: -q.turn } }
    return among(REAR, k - FRONT - 1, 4)
  }
  const around = (a: number, f: number, out: number) => { const p = grow(new THREE.Vector3(...scalp(a, f, out))); return [p.x, p.y + HEAD_Y, p.z] }
  const throat = covered('throat'), cape = covered('chest'), ahead = cape ? HAIR_LIES.frontOverCape : HAIR_LIES.front
  const behind = (x: number, y: number) => -restOver(over, x, y, throat ? HAIR_LIES.behindThick : HAIR_LIES.behind)
  const front = (x: number, y: number) => restOver(over, x, y, throat ? { ...ahead, floor: lerp(0.12, 0.152, smoothstep(y, 0.98, 1.14)) + ahead.gap } : ahead)
  const isFore = (k: number) => k <= FRONT || k >= cols - FRONT
  const sheet = skinned(cols, rows, false, (u, t, v) => {
    const k = Math.round(u * cols), { i, turn: raw, full } = at(k), turn = raw > Math.PI ? raw - Math.PI * 2 : raw, s = Math.sign(turn) || 1, w = Math.abs(turn), fore = isFore(k), down = Math.round(t * rows)
    const rim = k === 0 || k === cols ? 1 : 0, bulge = (f: number) => relief * (full - (fore ? 0.15 : 0.35)) * smoothstep(f, 0.3, 1.2), out = r + (flat ? 0.009 * (1 - smoothstep(w, 1.2, 1.7)) : 0) - rim * 0.005 * (hood ? 0.4 : 1)
    if (down <= CROWN) { const f = lerp(0, 1.66, down / CROWN); v.set(...around(turn, f, out + bulge(f)) as P3); return }
    const top = around(turn, 1.66, out + bulge(1.66)), low = HEAD_Y + (hood ? (fore ? -0.11 : -0.07) : -0.262), p = Math.min(1, (down - CROWN) / SIDE), j = FALL ? Math.max(0, down - CROWN - SIDE) / FALL : 0
    const side = (Math.PI - w) / (Math.PI - SPLIT), across = fore ? (w - FACE) / (SPLIT - FACE) : 0
    const notch = 0.075 * Math.pow(1 - full, 1.6) + 0.022 * wobble(i, 2.3), end = HEAD_Y + (fore ? -0.55 + 0.05 * across : HEM + 0.03 * side * side) + notch, y = j > 0 ? lerp(low, end, j) : lerp(top[1], low, p)
    if (hood) { v.set(top[0], y, top[2]); return }
    const near = Math.exp(-(((w - SPLIT) / 0.5) ** 2)), fall = 1 - smoothstep(y - HEAD_Y, lerp(-0.33, -0.345, near), lerp(-0.08, -0.25, near)), curl = relief * (full - 0.45) * (1 - 0.35 * j)
    const drift = 0.007 * Math.sin((y - 0.7) * 11 + i * 1.9) * j, x = s * (fore ? lerp(0.078, cape ? 0.146 : 0.164, across) * (1 - 0.06 * j) : Math.sin(side * Math.PI / 2) * lerp(0.176, 0.158, j)) + drift
    const z = fore ? front(x, y) + curl - rim * 0.008 - 0.006 * across ** 4 : behind(x, y) - curl - Math.cos(side * Math.PI / 2) * 0.026 * Math.sin(Math.min(1, 0.3 + j) * Math.PI * 0.6)
    v.set(lerp(top[0], x, fall), y, lerp(top[2] * lerp(1, 0.85, near * p), z, fall))
  })
  const tone = (a: number, t: number) => {
    const { i, full, turn } = at(Math.round((a / (Math.PI * 2)) * cols)), down = t * rows, f = down <= CROWN ? down / CROWN : 1, fallen = Math.max(0, (down - CROWN) / (rows - CROWN))
    const ring = Math.exp(-(((f - 0.56 - 0.03 * Math.sin(turn * 7)) / 0.13) ** 2)) * (1 - fallen) * full
    return mix(mix(c, GLOW, step(0.05 + 0.2 * ring + 0.05 * (i % 3) * full + 0.1 * fallen * full)), DEEP, step(0.4 * Math.pow(1 - full, 1.4) * smoothstep(f, 0.25, 0.7) + 0.1 * (1 - full) * fallen))
  }
  const seam = (k: number, row: number) => row >= CROWN + SIDE && (k === FRONT || k === cols - FRONT - 1), isAhead = (k: number) => k <= FRONT || k >= cols - FRONT - 1
  body.add(part(sheet, cols, (k, row) => (!isAhead(k) || k === FRONT || k === cols - FRONT - 1) && !seam(k, row)), tone, BEHIND)
  body.add(part(sheet, cols, (k, row) => isAhead(k) && !seam(k, row)), tone, cape ? DRAPED : AHEAD)
  if (!hood) body.add(skinned(16, 9, false, (u, t, v) => {
    const q = u * 2 - 1, y = lerp(HEAD_Y - 0.3, HEAD_Y + HEM + 0.05, t), x = Math.sin(q * Math.PI / 2) * lerp(0.156, 0.146, t), round = Math.sqrt(Math.max(0, 1 - q * q))
    v.set(x, y, behind(x, y) + round * lerp(DEPTH, DEPTH * 0.6, t * t) * Math.min(1, t * 5))
  }), mix(c, DEEP, 0.4), LINING)

  head.add(skinned(16, 6, false, (u, t, v) => { const a = lerp(-1.02, 1.02, u); v.set(...scalp(a, lerp(0, 1.16, t), r - 0.007 - 0.004 * t)) }), mix(c, DEEP, 0.35), SOFT)
  const { n, wide, thick, frame } = STYLE
  for (let i = 0; i < n; i++) {
    const a = lerp(-0.98, 0.98, i / (n - 1)) + 0.03 * wobble(i, 2.1), long = (flat ? 1.41 : 1.4) + 0.022 * wobble(i, 1.7) + 0.09 * a * a
    head.add(combed({ a, from: flat ? 0.7 : 0.16, to: long, turn: 0.04 * wobble(i, 4.1), wide: wide * (1 + 0.12 * wobble(i, 3.3)), thick, lift: flat || hood ? 0 : 0.008, flick: -0.004 }, r - 0.004 + 0.003 * (i % 2) + 0.009 * a * a, blunt, 11, 8, late), silk(c, DEEP, GLOW, i), SOFT)
  }
  for (const [i, a] of [-0.86, -0.6, -0.35, -0.1, 0.14, 0.4, 0.63, 0.88].entries()) head.add(combed({ a, from: 1.0, to: 1.41 + 0.05 * wobble(i, 2.6) + 0.09 * a * a, turn: 0.05 * wobble(i, 1.8), wide: 0.0062, thick: 0.004 }, r + 0.009 + 0.009 * a * a, slim, 8, 5), mix(c, i % 2 ? GLOW : DEEP, 0.06), SOFT)
  if (!hood && !flat) for (const [a, from, to] of FLYAWAYS) head.add(lock(Array.from({ length: 5 }, (_, k): P3 => { const t = k / 4; return scalp(a + 0.1 * t * t, lerp(from, to, t), r + 0.01 + 0.004 * t) }), 0.0028, 0.0022, slim, MIDDLE, 8, 4), mix(c, GLOW, 0.06), SOFT)
  if (!hood) for (const s of [-1, 1]) {
    const x = (k: number) => s * k
    head.add(lock([scalp(s * 0.6, 0.5, r - 0.016), scalp(s * 0.84, 1.1, r + 0.003), [x(0.142), -0.02, 0.1], [x(0.15), -0.085, 0.094], [x(0.139), -0.128, 0.086]], frame, frame * 0.5, pointed, MIDDLE, 10, 7), silk(c, DEEP, GLOW, s + 3), SOFT)
  }
}

const FLYAWAYS = [[0.75, 0.7, 1.35], [1.35, 0.55, 1.5], [2.0, 0.8, 1.75], [2.75, 0.6, 1.5], [3.6, 0.75, 1.8], [4.3, 0.55, 1.45], [4.95, 0.7, 1.6], [5.5, 0.6, 1.3]]
