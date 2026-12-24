import {
  SHELL, SIDES, kindOf, lengthOf, statesOf,
  type Catalog, type Fitting, type OnRoof, type OnWall, type Recipe, type RoofKind, type Size, type WallKind,
} from './types.ts'

const CLOSE = 1e-9
const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

export function findProblems(catalog: Catalog, recipe: Recipe, others: string[]): string[] {
  const wrong = shapeProblems(recipe)
  if (wrong.length) return wrong
  const size = sizeProblems(catalog, recipe.size)
  if (size.length) return size
  const parts = Object.entries(recipe.parts).flatMap(([name, f]) => partProblems(catalog, name, f, recipe.size))
  if (parts.length) return parts
  return [...stateProblems(catalog, recipe), ...seedProblems(recipe, others), ...clashes(catalog, recipe)]
}

function shapeProblems(recipe: Recipe) {
  if (!isRecord(recipe)) return ['there is no recipe']
  const wrong: string[] = []
  for (const key of ['size', 'parts'] as const) if (!isRecord(recipe[key])) wrong.push(`the recipe has no ${key}`)
  for (const key of ['states', 'seeds'] as const) if (recipe[key] !== undefined && !isRecord(recipe[key])) wrong.push(`${key} must be a list of names`)
  return wrong
}

function sizeProblems({ limits }: Catalog, size: Size) {
  return (Object.keys(limits) as (keyof Size)[]).flatMap((k) => {
    const [least, most] = limits[k], v = size[k]
    const fits = Number.isFinite(v) && v >= least && v <= most, given = typeof v === 'string' ? `'${v}'` : v
    return fits ? [] : [`${k} must be a number from ${least} to ${most}, not ${given}`]
  })
}

function partProblems(catalog: Catalog, name: string, f: Fitting, size: Size): string[] {
  if (SHELL.has(name)) return [`${name} is the name of a part every house has`]
  if (!isRecord(f)) return [`${name} is empty`]
  if (f.on !== 'roof' && !SIDES.includes(f.on)) return [`${name} is on ${f.on}, which is not a side of the house`]
  if (!Object.hasOwn(catalog.kinds, f.kind)) return [`${name} is an unknown kind of part: ${f.kind}`]
  const kind = catalog.kinds[f.kind]
  if ((kind.on === 'roof') !== (f.on === 'roof')) return [`${name} belongs on a ${kind.on}`]
  return f.on === 'roof' ? roofProblems(name, f, kind as RoofKind, size) : wallProblems(catalog, name, f, kind as WallKind, size)
}

function wallProblems({ corner }: Catalog, name: string, f: OnWall, kind: WallKind, size: Size) {
  if (!Number.isFinite(f.at)) return [`${name} has no place on the ${f.on} wall`]
  const wrong: string[] = [], half = lengthOf(size, f.on) / 2
  const room = half - (f.tight ? kind.width / 2 : (kind.spread ?? kind.width) / 2 + corner)
  if (Math.abs(f.at) > room + CLOSE) {
    wrong.push(`${name} is too near a corner of the ${f.on} wall: ${f.at} is past ${Math.max(0, room).toFixed(2)}`)
  }
  if (kind.to > size.height) wrong.push(`${name} is ${kind.to} high and the wall is only ${size.height}`)
  if (f.hole !== undefined) wrong.push(...holeProblems(name, f, kind, half))
  return wrong
}

function holeProblems(name: string, f: OnWall, kind: WallKind, half: number) {
  if (!isRecord(f.hole) || !kind.hole) return [`${name} cannot have a hole of its own`]
  const { at = f.at, width } = f.hole
  if (!Number.isFinite(at) || !Number.isFinite(width) || width <= 0) return [`the hole of ${name} has no size or place`]
  const fits = Math.abs(at) + width / 2 <= half && width <= kind.width * 2 && Math.abs(at - f.at) <= kind.width / 2
  return fits ? [] : [`the hole of ${name} does not fit it`]
}

function roofProblems(name: string, f: OnRoof, kind: RoofKind, size: Size) {
  if (!Number.isFinite(f.x) || !Number.isFinite(f.z)) return [`${name} has no place on the roof`]
  const fits = Math.abs(f.x) + kind.width / 2 <= size.width / 2 && Math.abs(f.z) + kind.depth / 2 <= size.depth / 2
  return fits ? [] : [`${name} does not stand on the roof`]
}

function stateProblems(catalog: Catalog, recipe: Recipe) {
  return Object.entries(recipe.states ?? {}).flatMap(([name, state]) => {
    if (!SHELL.has(name) && !Object.hasOwn(recipe.parts, name)) return [`there is no ${name} to be ${state}`]
    const can = statesOf(catalog, kindOf(recipe, name))
    return can.includes(state) ? [] : [`${name} cannot be ${state}, only ${can.join(' or ')}`]
  })
}

function seedProblems({ seed, seeds = {}, parts }: Recipe, others: string[]) {
  const known = (n: string) => SHELL.has(n) || Object.hasOwn(parts, n) || others.includes(n)
  const wrong = Object.keys(seeds).filter((n) => !known(n)).map((n) => `there is no ${n} to have a seed`)
  for (const [name, v] of Object.entries({ house: seed, ...seeds })) {
    if (!Number.isInteger(v)) wrong.push(`the seed of ${name} must be a whole number, not ${v}`)
  }
  return wrong
}

function clashes(catalog: Catalog, { parts }: Recipe) {
  const list = Object.entries(parts)
  return list.flatMap(([a, f], i) => list.slice(i + 1).flatMap(([b, g]) => {
    if (f.on !== g.on) return []
    const close = f.on === 'roof' ? closeOnRoof(catalog, f, g as OnRoof) : closeOnWall(catalog, f, g as OnWall)
    return close ? [`${a} and ${b} are too close on the ${f.on}${f.on === 'roof' ? '' : ' wall'}`] : []
  }))
}

function closeOnWall({ kinds, gap }: Catalog, a: OnWall, b: OnWall) {
  const ka = kinds[a.kind] as WallKind, kb = kinds[b.kind] as WallKind
  if (ka.from >= kb.to || kb.from >= ka.to) return false
  const tight = a.tight || b.tight, room = (k: WallKind) => (tight ? k.width : k.spread ?? k.width)
  return Math.abs(a.at - b.at) < (room(ka) + room(kb)) / 2 + gap - CLOSE
}

function closeOnRoof({ kinds, gap }: Catalog, a: OnRoof, b: OnRoof) {
  const ka = kinds[a.kind] as RoofKind, kb = kinds[b.kind] as RoofKind
  const room = (k: RoofKind, side: 'width' | 'depth') => k.spread ?? k[side]
  const near = (apart: number, side: 'width' | 'depth') => Math.abs(apart) < (room(ka, side) + room(kb, side)) / 2 + gap
  return near(a.x - b.x, 'width') && near(a.z - b.z, 'depth')
}

