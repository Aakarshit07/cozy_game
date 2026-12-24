import { seedFor, seeded, type Random } from './lay.ts'

export type Side = 'front' | 'right' | 'left' | 'back'
export type Size = { width: number; depth: number; height: number; rise: number; eaves: number }
export type Spot = { x: number; y: number; z: number }
export type Hole = { at?: number; width: number }
export type WallKind = { on: 'wall'; width: number; from: number; to: number; spread?: number; hole?: { width: number; from: number; to: number } }
export type RoofKind = { on: 'roof'; width: number; depth: number; sunk: number; above: number }
export type Catalog = {
  limits: Record<keyof Size, [least: number, most: number]>
  gap: number
  corner: number
  kinds: Record<string, WallKind | RoofKind>
  states: Record<string, string[]>
}
export type Fitting = { kind: string; on: Side; at: number; hole?: Hole } | { kind: string; on: 'roof'; x: number; z: number }
export type Recipe = {
  seed: number
  size: Size
  parts: Record<string, Fitting>
  states?: Record<string, string>
  seeds?: Record<string, number>
}
export type Part = Spot & { name: string; kind: string; state: string; side?: Side; turn: number; width: number; top: number }

export const SIDES: Side[] = ['front', 'right', 'left', 'back']
const CORNERS: [string, number, number][] = [['back left', -1, -1], ['front left', -1, 1], ['back right', 1, -1], ['front right', 1, 1]]
const TURNS: Record<Side, number> = { front: 0, right: Math.PI / 2, left: -Math.PI / 2, back: Math.PI }
const SHELL = new Set(['roof', ...SIDES.map((s) => `${s} wall`), ...CORNERS.map(([c]) => `${c} corner`)])
const WHOLE = ['whole']

const isLong = (side: Side) => side === 'front' || side === 'back'
const lengthOf = (size: Size, side: Side) => (isLong(side) ? size.width : size.depth)

export function place(part: Part, across: number, out = 0) {
  const c = Math.cos(part.turn), s = Math.sin(part.turn)
  return { x: part.x + c * across + s * out, z: part.z - s * across + c * out }
}

function wallSpot(size: Size, side: Side, at: number) {
  const out = (side === 'back' || side === 'left' ? -1 : 1) * (isLong(side) ? size.depth : size.width) / 2
  return isLong(side) ? { x: at, z: out } : { x: out, z: at }
}

export function roofOf({ width, depth, height, rise, eaves }: Size) {
  const half = depth / 2, slope = Math.atan2(rise, half), ridge = height + rise
  return {
    slope, ridge, width: width + eaves * 2, length: Math.hypot(rise, half) + eaves,
    heightAt: (z: number) => height + rise * (1 - Math.abs(z) / half),
    at: (down: number, lift = 0) => ({ y: ridge - Math.sin(slope) * down + Math.cos(slope) * lift, out: Math.cos(slope) * down + Math.sin(slope) * lift }),
  }
}

export function createKit(catalog: Catalog) {
  const statesOf = (kind: string) => catalog.states[kind] ?? WHOLE

  function sizeProblems(size: Size) {
    return (Object.keys(catalog.limits) as (keyof Size)[]).flatMap((k) => {
      const [least, most] = catalog.limits[k], v = size?.[k]
      return v >= least && v <= most ? [] : [`${k} must be from ${least} to ${most}, not ${v}`]
    })
  }
  function wallProblems(name: string, f: Fitting & { on: Side }, kind: WallKind, size: Size) {
    const out: string[] = [], room = lengthOf(size, f.on) / 2 - catalog.corner - kind.width / 2
    if (!Number.isFinite(f.at)) return [`${name} has no place on the ${f.on} wall`]
    if (Math.abs(f.at) > room + 1e-9) out.push(`${name} is too near a corner of the ${f.on} wall: ${f.at} is past ${Math.max(0, room).toFixed(2)}`)
    if (kind.to > size.height) out.push(`${name} is ${kind.to} high and the wall is only ${size.height}`)
    return out
  }
  function roofProblems(name: string, f: Fitting & { on: 'roof' }, kind: RoofKind, size: Size) {
    const fits = Math.abs(f.x) + kind.width / 2 <= size.width / 2 && Math.abs(f.z) + kind.depth / 2 <= size.depth / 2
    return fits ? [] : [`${name} does not stand on the roof`]
  }
  function clashes(recipe: Recipe) {
    const out: string[] = [], list = Object.entries(recipe.parts).flatMap(([name, f]) => (f.on === 'roof' ? [] : [{ name, ...f, k: catalog.kinds[f.kind] as WallKind }]))
    list.forEach((a, i) => {
      for (const b of list.slice(i + 1)) {
        if (a.on !== b.on || a.k.from >= b.k.to || b.k.from >= a.k.to) continue
        const width = Math.max(a.k.width + b.k.width, a.k.spread && b.k.spread ? a.k.spread + b.k.spread : 0)
        if (Math.abs(a.at - b.at) < width / 2 + catalog.gap) out.push(`${a.name} and ${b.name} are too close on the ${a.on} wall`)
      }
    })
    return out
  }

  function problems(recipe: Recipe): string[] {
    const { size, parts, states = {}, seeds = {} } = recipe, wrong = sizeProblems(size)
    if (wrong.length) return wrong
    for (const [name, f] of Object.entries(parts)) {
      const kind = Object.hasOwn(catalog.kinds, f.kind) ? catalog.kinds[f.kind] : undefined
      if (SHELL.has(name)) wrong.push(`${name} is the name of a part every house has`)
      if (f.on !== 'roof' && !SIDES.includes(f.on)) wrong.push(`${name} is on ${f.on}, which is not a side of the house`)
      else if (!kind) wrong.push(`${name} is an unknown kind of part: ${f.kind}`)
      else if ((kind.on === 'roof') !== (f.on === 'roof')) wrong.push(`${name} belongs on a ${kind.on}`)
      else wrong.push(...(f.on === 'roof' ? roofProblems(name, f, kind as RoofKind, size) : wallProblems(name, f, kind as WallKind, size)))
    }
    for (const [name, state] of Object.entries(states)) {
      if (!SHELL.has(name) && !Object.hasOwn(parts, name)) wrong.push(`there is no ${name} to be ${state}`)
      else if (!statesOf(kindOf(recipe, name)).includes(state)) wrong.push(`${name} cannot be ${state}, only ${statesOf(kindOf(recipe, name)).join(' or ')}`)
    }
    for (const [name, seed] of Object.entries({ house: recipe.seed, ...seeds })) if (!Number.isInteger(seed)) wrong.push(`the seed of ${name} must be a whole number, not ${seed}`)
    return wrong.length ? wrong : clashes(recipe)
  }

  function plan(recipe: Recipe) {
    const wrong = problems(recipe)
    if (wrong.length) throw new Error(`kit: ${wrong.join('; ')}`)
    const { size } = recipe, roof = roofOf(size)
    const named = (name: string) => { const kind = kindOf(recipe, name); return { name, kind, state: recipe.states?.[name] ?? statesOf(kind)[0] } }
    const holes: { side: Side; at: number; width: number; from: number; to: number }[] = []

    const fit = (name: string, f: Fitting): Part => {
      if (f.on === 'roof') {
        const k = catalog.kinds[f.kind] as RoofKind
        return { ...named(name), x: f.x, z: f.z, y: roof.heightAt(Math.abs(f.z) + k.depth / 2) - k.sunk, turn: 0, width: k.width, top: roof.ridge + k.above }
      }
      const k = catalog.kinds[f.kind] as WallKind
      if (k.hole) holes.push({ side: f.on, ...k.hole, at: f.hole?.at ?? f.at, width: f.hole?.width ?? k.hole.width })
      return { ...named(name), side: f.on, ...wallSpot(size, f.on, f.at), y: k.from, turn: TURNS[f.on], width: k.width, top: k.to }
    }
    const parts: Part[] = [
      ...SIDES.map((side) => ({ ...named(`${side} wall`), side, ...wallSpot(size, side, 0), y: 0, turn: TURNS[side], width: lengthOf(size, side), top: size.height })),
      ...CORNERS.map(([corner, x, z]) => ({ ...named(`${corner} corner`), x: (x * size.width) / 2, y: 0, z: (z * size.depth) / 2, turn: 0, width: 0, top: size.height })),
      { ...named('roof'), x: 0, y: size.height, z: 0, turn: 0, width: roof.width, top: roof.ridge },
      ...Object.entries(recipe.parts).map(([name, f]) => fit(name, f)),
    ]
    const byName = new Map(parts.map((p) => [p.name, p]))
    return {
      size, roof, parts,
      part: (name: string) => byName.get(name),
      random: (name: string): Random => seeded(recipe.seeds?.[name] ?? seedFor(recipe.seed, name)),
      inHole(side: Side, spot: Spot) {
        const at = isLong(side) ? spot.x : spot.z
        return holes.some((h) => h.side === side && Math.abs(at - h.at) < h.width / 2 && spot.y >= h.from && spot.y < h.to)
      },
    }
  }
  return { problems, plan }
}
export type Kit = ReturnType<typeof createKit>
export type House = ReturnType<Kit['plan']>

function kindOf(recipe: Recipe, name: string) {
  return SHELL.has(name) ? name.split(' ').at(-1)! : recipe.parts[name].kind
}

export { courses, layers, seeded, seedFor, shingles, type Random, type Shingle, type Spread } from './lay.ts'
