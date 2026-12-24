import { SIDES, isLong, lengthOf, roofOf, type House, type Side, type Size } from '../../../engine/kit/index.ts'
import { kit, QUIRKS, type Bricks, type Climber, type HouseRecipe, type Tear } from './recipe.ts'

const ONE_COLOUR = ['plaster', 'beam', 'wood', 'door'] as const
const MANY_COLOURS = ['stones', 'tiles', 'moss', 'leaves', 'roses'] as const
const COLOUR = /^#[0-9a-f]{6}$/i
const PATCH = { half: 0.51, below: 0.06, above: 0.32 }
const TEAR = { least: 0.3, ragged: 0.181, side: 0.3, ridge: 0.45, chimney: 0.6 }
const MOST = { stems: 40, reach: 8, roses: 0.6 }

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const areNumbers = (...all: unknown[]) => all.every((n) => Number.isFinite(n))

export function houseProblems(recipe: HouseRecipe): string[] {
  if (!isRecord(recipe)) return ['there is no recipe']
  const lists = (['bricks', 'climbers'] as const).filter((k) => recipe[k] !== undefined && !isRecord(recipe[k])).map((k) => `${k} must be a list of names`)
  if (lists.length) return lists
  const names = otherNames(recipe), wrong = kit.problems(recipe, names)
  if (wrong.length) return wrong
  const house = kit.plan(recipe, names)
  return [
    ...nameProblems(recipe, names), ...colourProblems(recipe.colours), ...quirkProblems(recipe),
    ...Object.entries(recipe.bricks ?? {}).flatMap(([name, b]) => brickProblems(house, name, b)),
    ...Object.entries(recipe.climbers ?? {}).flatMap(([name, c]) => climberProblems(recipe.size, name, c)),
    ...tearProblems(recipe),
  ]
}

export function planHouse(recipe: HouseRecipe): House {
  const wrong = houseProblems(recipe)
  if (wrong.length) throw new Error(`house: ${wrong.join('; ')}`)
  return kit.plan(recipe, otherNames(recipe))
}

function otherNames({ parts, bricks = {}, climbers = {} }: HouseRecipe) {
  const doors = isRecord(parts) ? Object.entries(parts).filter(([, f]) => f?.kind === 'door').map(([name]) => `${name} ivy`) : []
  return ['mended tiles', ...doors, ...Object.keys(bricks), ...Object.keys(climbers)]
}

function nameProblems({ parts }: HouseRecipe, names: string[]) {
  const all = [...Object.keys(parts), ...names]
  return [...new Set(all.filter((n, i) => all.indexOf(n) !== i))].map((n) => `two things are named ${n}`)
}

function colourProblems(colours: HouseRecipe['colours']) {
  if (!isRecord(colours)) return ['the recipe has no colours']
  const bad = (c: unknown) => typeof c !== 'string' || !COLOUR.test(c)
  const badList = (list: unknown) => !Array.isArray(list) || !list.length || list.some(bad)
  return [
    ...ONE_COLOUR.filter((k) => bad(colours[k])).map((k) => `${k} must be a colour such as #a48260, not ${colours[k]}`),
    ...MANY_COLOURS.filter((k) => badList(colours[k])).map((k) => `${k} must be a list of colours such as #a48260`),
  ]
}

function quirkProblems({ quirks = [] }: HouseRecipe) {
  if (!Array.isArray(quirks)) return ['quirks must be a list']
  return quirks.filter((q) => !QUIRKS.includes(q)).map((q) => `there is no quirk named ${q}`)
}

function brickProblems(house: House, name: string, b: Bricks) {
  if (!isRecord(b) || !SIDES.includes(b.on)) return [`${name} are on no wall`]
  if (!areNumbers(b.at, b.y)) return [`${name} have no place on the ${b.on} wall`]
  const low = b.y - PATCH.below, high = b.y + PATCH.above, half = lengthOf(house.size, b.on) / 2
  if (Math.abs(b.at) + PATCH.half > half || low < 0 || high > house.size.height) return [`${name} are off the ${b.on} wall`]
  if (b.tight) return []
  const spot = (u: number, y: number) => (isLong(b.on) ? { x: u, y, z: 0 } : { x: 0, y, z: u })
  const over = [-PATCH.half, 0, PATCH.half].some((u) => [low, high].some((y) => house.inHole(b.on, spot(b.at + u, y))))
  return over ? [`${name} are over a door or window`] : []
}

function climberProblems(size: Size, name: string, c: Climber) {
  if (!isRecord(c) || (c.on !== 'roof' && !SIDES.includes(c.on))) return [`${name} grows on no wall or roof`]
  const { from, spread, stems, reach, roses } = c, half = c.on === 'roof' ? roofOf(size).width / 2 : lengthOf(size, c.on as Side) / 2
  if (!areNumbers(from, spread) || Math.max(Math.abs(from), Math.abs(from + spread)) > half) return [`${name} starts off the ${c.on}`]
  const fits = Number.isInteger(stems) && stems > 0 && stems <= MOST.stems && reach > 0 && reach <= MOST.reach && roses >= 0 && roses <= MOST.roses
  return fits && areNumbers(reach, roses) ? [] : [`${name} needs stems up to ${MOST.stems}, reach up to ${MOST.reach} and roses from 0 to ${MOST.roses}`]
}

function tearProblems(recipe: HouseRecipe) {
  const { tear, size, states = {} } = recipe
  if (tear === undefined) return states.roof === 'torn' ? ['the roof is torn, but the recipe does not say where'] : []
  if (!isRecord(tear) || !areNumbers(tear.at, tear.down, tear.wide, tear.tall)) return ['the tear has no place or size']
  const { at, down, wide, tall, rafters } = tear, roof = roofOf(size), wrong: string[] = []
  if (wide < TEAR.least || tall < TEAR.least) wrong.push(`the tear must be at least ${TEAR.least} wide and tall`)
  const beside = Math.abs(at) + wide + TEAR.ragged + TEAR.side > roof.width / 2
  if (beside || down - tall < TEAR.ridge || down + tall > roof.length - size.eaves) wrong.push('the tear is too near an edge of the roof')
  const inside = Array.isArray(rafters) && rafters.every((x) => areNumbers(x) && Math.abs(x - at) < wide)
  if (!inside) wrong.push('the rafters are not inside the tear')
  for (const [name, f] of Object.entries(recipe.parts)) if (f.on === 'roof' && nearTear(tear, f, Math.cos(roof.slope))) wrong.push(`${name} stands in the tear`)
  return wrong
}

function nearTear({ at, down, wide, tall }: Tear, spot: { x: number; z: number }, flat: number) {
  if (spot.z + TEAR.chimney <= 0) return false
  const across = Math.abs(spot.x - at) < wide + TEAR.ragged + TEAR.chimney
  return across && Math.abs(spot.z / flat - down) < tall + TEAR.chimney / flat
}
