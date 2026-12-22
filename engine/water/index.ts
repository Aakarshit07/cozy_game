/**
 * The shape and movement of still water, with nothing about how it is drawn.
 * Distances are in world units. A shore distance is positive on land and negative in the water.
 */
export type Field = (x: number, z: number) => number
export type Point = { x: number; z: number }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

// ── shapes ──────────────────────────────────────────────────────

/** A lake made of round pools melted together: coves and points come free. `blend` is how softly they join. */
export function blobShore(pools: { x: number; z: number; r: number }[], blend = 2): Field {
  return (x, z) => {
    let d = 1e9
    for (const p of pools) {
      const e = Math.hypot(x - p.x, z - p.z) - p.r, k = Math.max(blend - Math.abs(d - e), 0) / blend
      d = Math.min(d, e) - k * k * blend * 0.25
    }
    return d
  }
}

/** A lake with any closed outline. */
export function outlineShore(points: Point[]): Field {
  return (x, z) => {
    let best = Infinity, inside = false
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]
      best = Math.min(best, toSegment(x, z, a.x, a.z, b.x, b.z))
      if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside
    })
    return inside ? -Math.sqrt(best) : Math.sqrt(best)
  }
}

/** Ground height beside and under the water: a rounded bed `deep` below it, and a bank that climbs `bank` above it. `slope` is the slope at the water's edge. */
export function basin(shore: number, o: { level: number; deep: number; bank: number; slope: number }) {
  const side = shore < 0 ? o.deep : o.bank
  return o.level + Math.sign(shore) * side * (1 - Math.exp((-Math.abs(shore) * o.slope) / side))
}

function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2
}

// ── the baked lake ──────────────────────────────────────────────

export type Lake = {
  /** Middle of the baked square, half its width, and texels along a side. */
  x: number; z: number; half: number; size: number; level: number
  /** Two numbers per texel: shore distance, and depth (negative over land). Rows run along +z. */
  data: Float32Array
  shoreDistance: Field
  depth: Field
}

/**
 * Finds the water in a square of ground and stores how far each point is from the shore, and how deep.
 * Works from ground heights alone, so it fits any terrain. Distances stop at `reach`.
 */
export function bakeLake(o: { ground: Field; level: number; x: number; z: number; half: number; size?: number; reach?: number }): Lake {
  const size = o.size ?? 128, reach = o.reach ?? 6, step = (o.half * 2) / size
  const at = (i: number) => (i + 0.5) * step - o.half
  const data = new Float32Array(size * size * 2)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) data[(j * size + i) * 2 + 1] = o.level - o.ground(o.x + at(i), o.z + at(j))
  const deep = (i: number, j: number) => data[(j * size + i) * 2 + 1]

  // the shoreline as short straight pieces, one or two in every cell it passes through
  const line: number[][] = []
  for (let j = 0; j < size - 1; j++) for (let i = 0; i < size - 1; i++) {
    const hits: number[] = []
    const edge = (i0: number, j0: number, i1: number, j1: number) => {
      const a = deep(i0, j0), b = deep(i1, j1)
      if (a > 0 === b > 0) return
      const t = a / (a - b)
      hits.push(at(i0) + (i1 - i0) * t * step, at(j0) + (j1 - j0) * t * step)
    }
    edge(i, j, i + 1, j); edge(i + 1, j, i + 1, j + 1); edge(i + 1, j + 1, i, j + 1); edge(i, j + 1, i, j)
    for (let k = 0; k + 3 < hits.length; k += 4) line.push(hits.slice(k, k + 4))
  }
  const best = new Float32Array(size * size).fill(reach * reach), span = Math.ceil(reach / step) + 1
  for (const [ax, az, bx, bz] of line) {
    const ci = Math.round((ax + o.half) / step - 0.5), cj = Math.round((az + o.half) / step - 0.5)
    for (let j = Math.max(0, cj - span); j <= Math.min(size - 1, cj + span); j++) for (let i = Math.max(0, ci - span); i <= Math.min(size - 1, ci + span); i++) {
      const k = j * size + i
      best[k] = Math.min(best[k], toSegment(at(i), at(j), ax, az, bx, bz))
    }
  }
  for (let k = 0; k < best.length; k++) data[k * 2] = data[k * 2 + 1] > 0 ? -Math.sqrt(best[k]) : Math.sqrt(best[k])

  const read = (c: number): Field => (x, z) => {
    const u = clamp((x - o.x + o.half) / step - 0.5, 0, size - 1), v = clamp((z - o.z + o.half) / step - 0.5, 0, size - 1)
    const i = Math.min(size - 2, Math.floor(u)), j = Math.min(size - 2, Math.floor(v)), f = u - i, g = v - j, k = (j * size + i) * 2 + c, n = size * 2
    return (data[k] * (1 - f) + data[k + 2] * f) * (1 - g) + (data[k + n] * (1 - f) + data[k + n + 2] * f) * g
  }
  return { x: o.x, z: o.z, half: o.half, size, level: o.level, data, shoreDistance: read(0), depth: read(1) }
}

/** Moves a point straight away from the water until its shore distance is at least `gap`. */
export function keepAshore(p: Point, shore: Field, gap = 0) {
  for (let i = 0; i < 16; i++) {
    const d = shore(p.x, p.z)
    if (d >= gap - 1e-4) return p
    const e = 0.05, gx = shore(p.x + e, p.z) - shore(p.x - e, p.z), gz = shore(p.x, p.z + e) - shore(p.x, p.z - e), n = Math.hypot(gx, gz)
    if (n < 1e-6) { p.x += gap - d; continue } // exactly in the middle: any way out will do
    p.x += (gx / n) * (gap - d)
    p.z += (gz / n) * (gap - d)
  }
  return p
}

// ── rings on the water ──────────────────────────────────────────

/** Seconds a ring lives. */
export const RING_LIFE = 4

/** A fixed number of spreading rings. When all are in use, the one closest to fading gives way. */
export class Ripples {
  /** x, z, age in seconds, strength: four numbers per ring, ready for a shader. Unused rings have strength 0. */
  readonly data: Float32Array
  constructor(max = 12) { this.data = new Float32Array(max * 4) }
  get active() { let n = 0; for (let k = 3; k < this.data.length; k += 4) if (this.data[k] > 0) n++; return n }
  add(x: number, z: number, strength = 1) {
    let slot = 0, least = Infinity
    for (let k = 0; k < this.data.length; k += 4) {
      const left = this.data[k + 3] * (1 - this.data[k + 2] / RING_LIFE)
      if (left < least) { least = left; slot = k }
    }
    if (strength > least) this.data.set([x, z, 0, strength], slot)
  }
  update(dt: number) {
    for (let k = 0; k < this.data.length; k += 4) {
      if (!this.data[k + 3]) continue
      this.data[k + 2] += dt
      if (this.data[k + 2] >= RING_LIFE) this.data[k + 3] = 0
    }
  }
}

// ── floating ────────────────────────────────────────────────────

/** How something resting on the water rises (y) and leans (x and z) at a moment. Multiply by its size. */
export function float(x: number, z: number, time: number) {
  const a = x * 0.7 + time * 0.9, b = z * 0.8 - time * 0.7
  return { y: (Math.sin(a) + Math.sin(b)) * 0.5, leanX: Math.cos(b + 0.6) * 0.5, leanZ: -Math.cos(a + 0.4) * 0.5 }
}
/** The same motion for a vertex shader: `vec3 floatAt(vec2 xz, float time)` gives y, leanX, leanZ. */
export const FLOAT_GLSL = /* glsl */ `
vec3 floatAt(vec2 p, float time){
  float a = p.x*.7+time*.9, b = p.y*.8-time*.7;
  return vec3(sin(a)+sin(b), cos(b+.6), -cos(a+.4))*.5;
}`
