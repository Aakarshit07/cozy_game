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
  if (!hood) for (const s of [-1, 1]) {
    const x = (k: number) => s * k
    head.add(lock([scalp(s * 0.6, 0.5, r - 0.016), scalp(s * 0.84, 1.1, r + 0.003), [x(0.142), -0.02, 0.1], [x(0.15), -0.085, 0.094], [x(0.143), -0.135, 0.1], [x(0.128), -0.178, 0.112]], frame, frame * 0.5, pointed, MIDDLE, 10, 7), silk(c, DEEP, GLOW, s + 3), SOFT)
  }
}

const INK = '#241016', EMBER = '#ff9a78'
const CLUMPS = [
  { from: -0.2, to: 0.16, tip: 1.6, lean: 0.4 }, { from: 0.16, to: 0.5, tip: 1.5, lean: 0.7 }, { from: 0.5, to: 0.88, tip: 1.55, lean: 0.75 }, { from: 0.88, to: 1.3, tip: 1.86, lean: 0.6 },
  { from: 1.3, to: 1.86, tip: 2.0, lean: 0.62 }, { from: 1.86, to: 2.42, tip: 2.22, lean: 0.6 }, { from: 2.42, to: 2.96, tip: 2.4, lean: 0.56 }, { from: 2.96, to: 3.42, tip: 2.46, lean: 0.45 },
  { from: 3.42, to: 3.94, tip: 2.36, lean: 0.4 }, { from: 3.94, to: 4.5, tip: 2.2, lean: 0.4 }, { from: 4.5, to: 5.0, tip: 1.98, lean: 0.38 }, { from: 5.0, to: 5.4, tip: 1.84, lean: 0.4 },
  { from: 5.4, to: 5.76, tip: 1.64, lean: 0.36 }, { from: 5.76, to: Math.PI * 2 - 0.2, tip: 1.5, lean: 0.4 },
]
const CROP = { each: 9, rows: 15, relief: 0.013, notch: 0.36, fringe: 0.25, clear: 0.012, sweep: 0.34, lift: 0.017, flick: 0.062 }
const COWLICK: P3[][] = [[[0.0, 0.166, 0.03], [0.022, 0.19, 0.04], [0.052, 0.197, 0.056], [0.084, 0.184, 0.072]], [[0.0, 0.166, 0.03], [-0.02, 0.187, 0.044], [-0.047, 0.19, 0.064], [-0.072, 0.173, 0.08]]]

function clumpAt(k: number) {
  const i = Math.min(CLUMPS.length - 1, Math.floor(k / CROP.each)), clump = CLUMPS[i], s = k / CROP.each - i
  const bent = s < clump.lean ? (s / clump.lean) * 0.5 : 0.5 + ((s - clump.lean) / (1 - clump.lean)) * 0.5
  return { i, clump, turn: lerp(clump.from, clump.to, s), full: Math.sin(Math.PI * bent), point: 1 - Math.pow(Math.abs(2 * bent - 1), 0.9), deep: 0.55 + 0.45 * wobble(i, 2.6) }
}

export const tousled: Make = ({ head }, { dyes: [c], covered }) => {
  const flat = covered('crown'), hood = covered('nape') && !flat, tight = flat || hood, r = flat ? 0.166 : 0.169, start = flat ? 0.5 : 0
  const cols = CLUMPS.length * CROP.each, { rows } = CROP, relief = CROP.relief * (tight ? 0.4 : 1), night = mix(c, INK, 0.85)
  const at = (u: number) => clumpAt(Math.round(u * cols) % cols)
  const hem = (point: number, tip: number) => tip - (tip < 1.7 ? CROP.fringe : CROP.notch) * (1 - point)
  const crop = skinned(cols, rows, true, (u, t, v) => {
    const { i, clump, turn, full, point, deep } = at(u), end = hem(point, clump.tip), inner = t > 0.99, down = inner ? 0.97 : Math.min(1, t / (1 - 1 / rows)), f = lerp(start, end, down)
    const strand = smoothstep(f, 0.55 + 0.3 * deep, 1.55), swirl = smoothstep(f, 0.1, 1.5), side = smoothstep(Math.abs(Math.PI - turn), 2.75, 1.7), free = tight ? CROP.clear * smoothstep(Math.cos(turn), -0.2, 0.5) * smoothstep(f, 0.7, 1.1) : CROP.lift * Math.sin(Math.PI * Math.min(1, f / 1.5)) + CROP.flick * (0.6 + 0.4 * wobble(i, 1.7)) * point * down ** 4 * side + 0.004 * wobble(i, 3.3) * strand * full
    v.set(...scalp(turn + (CROP.sweep * swirl * Math.sin(turn * 0.5 + 0.9) + 0.1 * wobble(i, 1.3) * point * down ** 3 * side) * (tight ? 0.4 : 1), f, r + relief * (1.5 - 0.7 * deep) * strand * (full - (tight ? 0.1 : 0.35)) + free - (inner ? 0.012 : 0)))
  })
  const tone = (a: number, t: number) => {
    const { i, clump, turn, full, point, deep } = at(a / (Math.PI * 2)), f = lerp(start, hem(point, clump.tip), t)
    const ring = Math.exp(-(((f - 0.78 - 0.04 * Math.sin(turn * 5)) / 0.16) ** 2)) * full, front = Math.max(0, Math.cos(turn)) ** 26
    const shade = mix(mix(c, EMBER, step(0.03 + 0.2 * ring + 0.04 * (i % 3) * full)), INK, step(0.34 * Math.pow(1 - full, 1.6) * smoothstep(f, 0.5 + 0.4 * deep, 1.5)))
    return mix(shade, night, step(1 - smoothstep(f, 0.12 + 0.35 * front, 0.34 + 0.95 * front)))
  }
  head.add(crop, tone, SOFT)
  head.add(skinned(28, 6, true, (u, t, v) => { const a = u * Math.PI * 2, back = Math.max(0, -Math.cos(a)); v.set(...scalp(a, lerp(start, 1.24 + 0.72 * Math.sqrt(back) + 0.24 * Math.abs(Math.sin(a)), t), r - 0.011)) }), mix(c, INK, 0.45), SOFT)
  if (!tight) for (const path of COWLICK) head.add(lock(path, 0.017, 0.011, pointed, [0, 0.06, 0], 8, 7), night, SOFT)
}
