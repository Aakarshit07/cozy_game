export type GovernorOptions = {
  levels: number
  start?: number
  slow?: number
  fast?: number
  spell?: number
  down?: number
  up?: number
  settle?: number
}

export function createGovernor(o: GovernorOptions) {
  const last = Math.max(0, Math.floor(o.levels) - 1), slow = o.slow ?? 1 / 38, fast = o.fast ?? 1 / 50
  const spell = o.spell ?? 1.5, down = o.down ?? 3, up = o.up ?? 8, settle = o.settle ?? 4
  const clamp = (n: number) => Math.min(last, Math.max(best, Math.floor(n) || 0))
  let best = 0, level = 0
  level = clamp(o.start ?? 0)
  let quiet = settle, time = 0, frames = 0, bad = 0, good = 0, hiccup = false, patience = up, climbed = false
  let first = 0, hopeless = 0
  const restart = () => { time = frames = bad = good = 0 }
  const move = (to: number) => {
    level = to
    restart()
    quiet = 1
  }
  return {
    get level() { return level },
    tick(dt: number): boolean {
      if (!(dt > 0)) return false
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
    near(x: number, z: number, reach: number, out: T[] = []): T[] {
      out.length = 0
      for (let i = cell(x - reach); i <= cell(x + reach); i++) for (let j = cell(z - reach); j <= cell(z + reach); j++) {
        const c = cells.get(i + ',' + j)
        if (c) for (const item of c.items) out.push(item)
      }
      return out
    },
    cells: () => [...cells.values()],
  }
}

export function createPool<T>(size: number, make: (i: number) => T) {
  const items = Array.from({ length: size }, (_, i) => make(i))
  let count = 0
  return {
    get count() { return count },
    items: items as readonly T[],
    take(): T | undefined { return count < size ? items[count++] : undefined },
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

export function createBudget(now: () => number) {
  const queue: (() => unknown)[] = []
  return {
    get waiting() { return queue.length },
    add(...steps: (() => unknown)[]) { queue.push(...steps) },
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

export function eachTile(cx: number, cz: number, radius: number, tile: number, visit: (x: number, z: number, away: number) => void) {
  const far = radius + tile * Math.SQRT1_2
  for (let i = Math.floor((cx - radius) / tile); i * tile < cx + radius; i++) for (let j = Math.floor((cz - radius) / tile); j * tile < cz + radius; j++) {
    const x = (i + 0.5) * tile, z = (j + 0.5) * tile, dx = x - cx, dz = z - cz, away = Math.sqrt(dx * dx + dz * dz)
    if (away < far) visit(x, z, away)
  }
}

export { createPacer, type Pacer } from './pace.ts'
export { createMeter, spread, type Meter, type Reading, type Spread } from './meter.ts'
export { inspectShape, solidCorners, type Shape, type ShapeReport } from './shape.ts'
