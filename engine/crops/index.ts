/**
 * Growing things in plots. No dependencies, no drawing, and no clock of its own.
 * Time is whatever unit you like (days, seconds), as long as crops and `advance` use the same one.
 */
export type Crop = {
  id: string
  name: string
  /** How many looks it goes through, from just planted (0) to ripe (stages - 1). At least 2. */
  stages: number
  /** Time from seed to ripe while the soil is wet. */
  time: number
  /** Fewest and most per harvest. */
  yields: [number, number]
  /** Seeds handed back when the plant is finished. */
  seeds: [number, number]
  /** Can be harvested `times` in all, ripening again after `time`. Without this, once. */
  again?: { times: number; time: number }
  /** When it may be planted. Without this, always. Plants already in the ground keep growing. */
  seasons?: string[]
}
export type GardenOptions = {
  crops: Crop[]
  plots: number
  /** How long one watering lasts. */
  soak: number
  /** Growing speed in dry soil, where wet soil is 1. */
  dry?: number
  /** Decides the harvests. The same seed and the same actions give the same garden. */
  seed?: number
  /** What toJSON() gave last time. Anything broken in it is ignored. */
  saved?: unknown
}
export type Look = { crop: string; stage: number; stages: number; /** 0 to 1 */ progress: number; ripe: boolean }
export type Growth = { plot: number; crop: string; stage: number; ripe: boolean }
export type Harvest = { crop: string; amount: number; seeds: number; /** The plant stays, and will ripen again. */ stays: boolean }

/** `grown` was true at time `since`; growth since then is worked out when asked, so steps of any length agree. */
type Plot = { wetUntil: number; crop: Crop | null; grown: number; since: number; picked: number; stage: number }

export function createGarden({ crops, plots: size, soak, dry = 0.5, seed = 1, saved }: GardenOptions) {
  if (!Number.isInteger(size) || size < 0) throw new Error('plots must be a whole number')
  if (!(soak >= 0 && soak < Infinity) || !(dry >= 0 && dry <= 1)) throw new Error('soak must be 0 or more, and dry from 0 to 1')
  const kinds = new Map(crops.map((c) => [c.id, checked(c)]))
  if (kinds.size !== crops.length) throw new Error('two crops share an id')
  let now = 0, dice = seed | 0
  const plots: Plot[] = Array.from({ length: size }, () => ({ wetUntil: 0, crop: null, grown: 0, since: 0, picked: 0, stage: 0 }))
  restore(saved)

  function grown(p: Plot) {
    const wet = Math.max(0, Math.min(now, p.wetUntil) - p.since)
    return Math.min(p.crop!.time, p.grown + wet + (now - p.since - wet) * dry)
  }
  function stageOf(p: Plot) {
    const c = p.crop!, g = grown(p)
    return g >= c.time ? c.stages - 1 : Math.min(c.stages - 2, Math.floor((g / c.time) * (c.stages - 1)))
  }
  /** Remembers growth so far, before something changes how it goes on. */
  function settle(p: Plot) {
    if (p.crop) p.grown = grown(p)
    p.since = now
  }
  function roll([lo, hi]: [number, number]) {
    dice = (dice + 0x6d2b79f5) | 0
    let t = Math.imul(dice ^ (dice >>> 15), 1 | dice)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return lo + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo + 1))
  }
  function restore(from: unknown) {
    const s = from as { time?: unknown; dice?: unknown; plots?: unknown } | null
    if (!s || typeof s !== 'object' || !amount(s.time) || !Array.isArray(s.plots)) return
    now = s.time
    if (Number.isInteger(s.dice)) dice = (s.dice as number) | 0
    plots.forEach((p, i) => {
      p.since = now
      const q = (s.plots as unknown[])[i] as { wet?: unknown; crop?: unknown; grown?: unknown; picked?: unknown } | null
      if (!q || typeof q !== 'object') return
      if (amount(q.wet)) p.wetUntil = now + Math.min(q.wet, soak)
      const c = typeof q.crop === 'string' ? kinds.get(q.crop) : undefined
      if (!c) return
      p.crop = c
      p.grown = amount(q.grown) ? Math.min(q.grown, c.time) : 0
      p.picked = Number.isInteger(q.picked) ? Math.max(0, Math.min(q.picked as number, (c.again?.times ?? 1) - 1)) : 0
      p.stage = stageOf(p)
    })
  }

  return {
    size,
    get time() { return now },
    crop: (id: string) => kinds.get(id),
    /** What stands in a plot, or null if it is empty. */
    look(plot: number): Look | null {
      const p = plots[plot]
      if (!p?.crop) return null
      const stage = stageOf(p)
      return { crop: p.crop.id, stage, stages: p.crop.stages, progress: grown(p) / p.crop.time, ripe: stage === p.crop.stages - 1 }
    },
    /** How wet the soil is, from 0 to 1. */
    wet(plot: number) {
      const p = plots[plot]
      return p && soak > 0 ? Math.max(0, p.wetUntil - now) / soak : 0
    },
    /** Time left until ripe if nobody waters again, 0 when ripe. Infinity if dry soil stops growth. Null when empty. */
    ready(plot: number): number | null {
      const p = plots[plot]
      if (!p?.crop) return null
      const left = p.crop.time - grown(p), wet = Math.max(0, p.wetUntil - now)
      return left <= wet ? left : wet + (left - wet) / dry
    },
    /** Returns false if the plot is taken, the crop is unknown, or it is the wrong season. */
    plant(plot: number, id: string, season?: string): boolean {
      const p = plots[plot], c = kinds.get(id)
      if (!p || p.crop || !c || (c.seasons && season !== undefined && !c.seasons.includes(season))) return false
      p.crop = c
      p.grown = p.picked = p.stage = 0
      p.since = now
      return true
    },
    /** Wets the soil, planted or not. */
    water(plot: number): boolean {
      const p = plots[plot]
      if (!p) return false
      settle(p)
      p.wetUntil = now + soak
      return true
    },
    /** Takes what is ripe, or returns null if nothing is. */
    harvest(plot: number): Harvest | null {
      const p = plots[plot], c = p?.crop
      if (!c || grown(p) < c.time) return null
      const amount = roll(c.yields), stays = p.picked + 1 < (c.again?.times ?? 1)
      if (stays) {
        p.picked++
        p.grown = c.time - c.again!.time
        p.since = now
        p.stage = stageOf(p)
      } else p.crop = null
      return { crop: c.id, amount, seeds: stays ? 0 : roll(c.seeds), stays }
    },
    /** Lets time pass, and tells which plants reached a new stage (only the newest, if several went by). */
    advance(time: number): Growth[] {
      if (!amount(time)) return []
      now += time
      const news: Growth[] = []
      plots.forEach((p, plot) => {
        if (!p.crop || p.stage === p.crop.stages - 1) return
        const stage = stageOf(p)
        if (stage === p.stage) return
        p.stage = stage
        news.push({ plot, crop: p.crop.id, stage, ripe: stage === p.crop.stages - 1 })
      })
      return news
    },
    toJSON: () => ({
      time: now, dice,
      plots: plots.map((p) => {
        const wet = Math.max(0, p.wetUntil - now)
        return p.crop ? { wet, crop: p.crop.id, grown: grown(p), picked: p.picked } : { wet }
      }),
    }),
  }
}
export type Garden = ReturnType<typeof createGarden>

const amount = (n: unknown): n is number => typeof n === 'number' && n >= 0 && n < Infinity
/** Mistakes in the crop list are the maker's, so they are told at once. */
function checked(c: Crop): Crop {
  const range = ([lo, hi]: [number, number]) => Number.isInteger(lo) && Number.isInteger(hi) && lo >= 0 && hi >= lo
  const again = !c.again || (Number.isInteger(c.again.times) && c.again.times > 0 && c.again.time > 0 && c.again.time <= c.time)
  if (!Number.isInteger(c.stages) || c.stages < 2 || !amount(c.time) || c.time === 0 || !range(c.yields) || !range(c.seeds) || !again) throw new Error(`crop "${c.id}" is not described properly`)
  return c
}
