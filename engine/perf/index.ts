/**
 * Speed tools that need no drawing library: a governor that picks how much detail a
 * computer can afford, a grid for finding what is near, a fixed-size pool, and a
 * budget that spreads long work over many frames.
 */

// ── quality governor ────────────────────────────────────────────
export type GovernorOptions = {
  /** How many levels there are. 0 is the best looking, the last is the fastest. */
  levels: number
  start?: number
  /** Average seconds a frame above which a spell counts as slow. */
  slow?: number
  /** Average seconds a frame below which a spell counts as fast. */
  fast?: number
  /** Seconds in one spell. Every decision looks at whole spells, never at single frames. */
  spell?: number
  /** Slow spells in a row before the picture softens. */
  down?: number
  /** Fast spells in a row before it tries the better level again. */
  up?: number
  /** Seconds to ignore at the start, while things load. */
  settle?: number
}

/**
 * Watches frame times and answers with a level. It goes down quickly and up slowly, and each
 * time a better level turns out too slow it waits twice as long before trying that again, so
 * the picture never flickers between two levels. If even the fastest level does not help, detail
 * was not the problem (a screen held at 30 frames a second, say), so it gives the looks back.
 */
export function createGovernor(o: GovernorOptions) {
  const last = Math.max(0, Math.floor(o.levels) - 1), slow = o.slow ?? 1 / 38, fast = o.fast ?? 1 / 50
  const spell = o.spell ?? 1.5, down = o.down ?? 3, up = o.up ?? 8, settle = o.settle ?? 4
  const clamp = (n: number) => Math.min(last, Math.max(best, Math.floor(n) || 0))
  let best = 0, level = 0
  level = clamp(o.start ?? 0)
  let quiet = settle, time = 0, frames = 0, bad = 0, good = 0, hiccup = false, patience = up, climbed = false
  let first = 0, hopeless = 0 // mean frame time before the first step down, and the one that no level could better
  const restart = () => { time = frames = bad = good = 0 }
  const move = (to: number) => {
    level = to
    restart()
    quiet = 1 // changing level costs a slow frame or two of its own
  }
  return {
    get level() { return level },
    /** Call once a frame with the seconds since the last one. Returns true when `level` has changed. */
    tick(dt: number): boolean {
      if (!(dt > 0)) return false
      // One long frame is loading or a hidden tab, not a slow computer. Two in a row are real.
      if (dt > 0.25 && !hiccup) { hiccup = true; return false }
      hiccup = dt > 0.25
      if (quiet > 0) { quiet -= Math.min(dt, 0.25); return false }
      time += dt
      frames++
      if (time < spell) return false
      const mean = time / frames
      time = frames = 0
      bad = mean > slow ? bad + 1 : 0
      good = mean < fast ? good + 1 : 0
      if (hopeless && mean < hopeless * 0.7) hopeless = 0
      if (bad >= down && level < last && mean > hopeless * 1.3) {
        if (level === best) first = mean
        if (climbed) patience = Math.min(patience * 2, up * 32)
        climbed = false
        move(level + 1)
        return true
      }
      if (bad >= down && level === last && last > best && mean > first * 0.85) {
        hopeless = mean
        move(best)
        return true
      }
      if (good >= patience && level > best) {
        climbed = true
        move(level - 1)
        return true
      }
      return false
    },
    /** The player's own choice: go to this level now, and never look better than `ceiling` on its own. */
    choose(to: number, ceiling = to) {
      best = Math.min(last, Math.max(0, Math.floor(ceiling) || 0))
      patience = up
      climbed = false
      first = hopeless = 0
      move(clamp(to))
    },
  }
}
export type Governor = ReturnType<typeof createGovernor>

// ── spatial grid ────────────────────────────────────────────────
/** Things sorted into square cells on the ground, to find what is near without looking at everything. */
export function createGrid<T>(size: number) {
  const cells = new Map<string, { x: number; z: number; items: T[] }>()
  const cell = (n: number) => Math.floor(n / size)
  return {
    size,
    add(x: number, z: number, item: T) {
      const i = cell(x), j = cell(z), key = i + ',' + j
      const c = cells.get(key)
      if (c) c.items.push(item)
      else cells.set(key, { x: (i + 0.5) * size, z: (j + 0.5) * size, items: [item] })
    },
    /** Every item in the cells that touch this square, written into `out`, which is returned. */
    near(x: number, z: number, reach: number, out: T[] = []): T[] {
      out.length = 0
      for (let i = cell(x - reach); i <= cell(x + reach); i++) for (let j = cell(z - reach); j <= cell(z + reach); j++) {
        const c = cells.get(i + ',' + j)
        if (c) for (const item of c.items) out.push(item)
      }
      return out
    },
    /** All cells in use, each with the middle of its square. */
    cells: () => [...cells.values()],
  }
}

// ── pool ────────────────────────────────────────────────────────
/** A fixed number of objects used again and again, so nothing is made or thrown away while playing. */
export function createPool<T>(size: number, make: (i: number) => T) {
  const items = Array.from({ length: size }, (_, i) => make(i))
  let count = 0
  return {
    get count() { return count },
    /** The items in use are the first `count` of these. */
    items: items as readonly T[],
    /** Hands out an item to fill in, or undefined when all are in use. */
    take(): T | undefined { return count < size ? items[count++] : undefined },
    /** Visits every item in use, and takes back the ones for which `keep` answers false. */
    each(keep: (item: T, i: number) => boolean) {
      for (let i = 0; i < count;) {
        const item = items[i]
        if (keep(item, i)) { i++; continue }
        count--
        items[i] = items[count]
        items[count] = item
      }
    },
  }
}

// ── frame budget ────────────────────────────────────────────────
/** Long work cut into small steps. Each frame does as many as fit, and always at least one. */
export function createBudget(now: () => number) {
  const queue: (() => unknown)[] = []
  return {
    get waiting() { return queue.length },
    add(...steps: (() => unknown)[]) { queue.push(...steps) },
    /** Work for about `ms` milliseconds. Returns true when nothing is left. */
    run(ms: number): boolean {
      const end = now() + ms
      while (queue.length) {
        queue.shift()!()
        if (now() >= end) break
      }
      return !queue.length
    },
  }
}

// ── wrapped tiles ───────────────────────────────────────────────
/**
 * For a square of ground that travels with the camera and repeats for ever, such as a lawn.
 * Splits it into `n` by `n` tiles fixed to the world and calls `visit` for each one within
 * `radius` of the centre. Tiles stay put as the centre moves; only the outermost change.
 */
export function eachTile(cx: number, cz: number, radius: number, tile: number, visit: (x: number, z: number, away: number) => void) {
  const far = radius + tile * Math.SQRT1_2
  for (let i = Math.floor((cx - radius) / tile); i * tile < cx + radius; i++) for (let j = Math.floor((cz - radius) / tile); j * tile < cz + radius; j++) {
    const x = (i + 0.5) * tile, z = (j + 0.5) * tile, dx = x - cx, dz = z - cz, away = Math.sqrt(dx * dx + dz * dz)
    if (away < far) visit(x, z, away)
  }
}

export { createPacer, type Pacer } from './pace.ts'
export { createMeter, type Meter, type Reading } from './meter.ts'
