import { findProblems } from './check.ts'
import { seedFor, seeded, type Random } from './lay.ts'
import {
  CORNERS, SIDES, isLong, kindOf, lengthOf, statesOf,
  type Catalog, type Fitting, type Part, type Recipe, type RoofKind, type Side, type Size, type Spot, type WallKind,
} from './types.ts'

const TURNS: Record<Side, number> = { front: 0, right: Math.PI / 2, left: -Math.PI / 2, back: Math.PI }
type Opening = { side: Side; at: number; width: number; from: number; to: number }

export function place(part: Part, across: number, out = 0) {
  const c = Math.cos(part.turn), s = Math.sin(part.turn)
  return { x: part.x + c * across + s * out, z: part.z - s * across + c * out }
}

function wallSpot(size: Size, side: Side, at: number) {
  const out = (side === 'back' || side === 'left' ? -1 : 1) * (isLong(side) ? size.depth : size.width) / 2
  return isLong(side) ? { x: at, z: out } : { x: out, z: at }
}

export function roofOf({ width, depth, height, rise, eaves }: Size) {
  const half = depth / 2, slope = Math.atan2(rise, half), ridge = height + rise, down = Math.sin(slope), across = Math.cos(slope)
  return {
    slope, ridge, width: width + eaves * 2, length: Math.hypot(rise, half) + eaves,
    heightAt: (z: number) => height + rise * (1 - Math.abs(z) / half),
    at: (along: number, lift = 0) => ({ y: ridge - down * along + across * lift, out: across * along + down * lift }),
  }
}

export function createKit(catalog: Catalog) {
  const problems = (recipe: Recipe, others: string[] = []) => findProblems(catalog, recipe, others)

  function plan(recipe: Recipe, others: string[] = []) {
    const wrong = problems(recipe, others)
    if (wrong.length) throw new Error(`kit: ${wrong.join('; ')}`)
    const { size } = recipe, roof = roofOf(size), openings: Opening[] = []
    const named = (name: string) => {
      const kind = kindOf(recipe, name), states = recipe.states ?? {}
      return { name, kind, state: Object.hasOwn(states, name) ? states[name] : statesOf(catalog, kind)[0] }
    }
    const fit = (name: string, f: Fitting): Part => {
      if (f.on === 'roof') {
        const k = catalog.kinds[f.kind] as RoofKind, y = roof.heightAt(Math.abs(f.z) + k.depth / 2) - k.sunk
        return { ...named(name), x: f.x, z: f.z, y, turn: 0, width: k.width, top: roof.ridge + k.above }
      }
      const k = catalog.kinds[f.kind] as WallKind
      if (k.hole) openings.push({ side: f.on, ...k.hole, at: f.hole?.at ?? f.at, width: f.hole?.width ?? k.hole.width })
      return { ...named(name), side: f.on, ...wallSpot(size, f.on, f.at), y: k.from, turn: TURNS[f.on], width: k.width, top: k.to }
    }
    const walls = SIDES.map((side) => (
      { ...named(`${side} wall`), side, ...wallSpot(size, side, 0), y: 0, turn: TURNS[side], width: lengthOf(size, side), top: size.height }))
    const corners = CORNERS.map(([corner, x, z]) => (
      { ...named(`${corner} corner`), x: (x * size.width) / 2, y: 0, z: (z * size.depth) / 2, turn: 0, width: 0, top: size.height }))
    const cover = { ...named('roof'), x: 0, y: size.height, z: 0, turn: 0, width: roof.width, top: roof.ridge }
    const parts: Part[] = [...walls, ...corners, cover, ...Object.entries(recipe.parts).map(([name, f]) => fit(name, f))]
    const byName = new Map(parts.map((p) => [p.name, p]))
    return {
      size, roof, parts,
      part: (name: string) => byName.get(name),
      random: (name: string): Random => seeded(recipe.seeds?.[name] ?? seedFor(recipe.seed, name)),
      inHole(side: Side, spot: Spot) {
        const at = isLong(side) ? spot.x : spot.z
        return openings.some((o) => o.side === side && Math.abs(at - o.at) < o.width / 2 && spot.y >= o.from && spot.y < o.to)
      },
    }
  }
  return { problems, plan }
}
export type Kit = ReturnType<typeof createKit>
export type House = ReturnType<Kit['plan']>

export { courses, layers, seeded, seedFor, shingles, type Random, type Shingle, type Spread } from './lay.ts'
export {
  SIDES, isLong, lengthOf,
  type Catalog, type Fitting, type Hole, type Part, type Recipe, type RoofKind, type Side, type Size, type Spot, type WallKind,
} from './types.ts'
