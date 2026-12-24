import { seeded, type Side } from '../engine/kit/index.ts'
import { houseProblems } from '../src/world/house/check.ts'
import { COTTAGE_RECIPE, type HouseRecipe } from '../src/world/house/recipe.ts'
import { SECOND_HOUSE } from './second-house.ts'

const SIZES = { width: [5, 9], depth: [4, 6], height: [2.7, 3.6], rise: [1.8, 3.6], eaves: [0.4, 0.7] } as const
const SIDES: Side[] = ['front', 'right', 'left', 'back']
const KINDS = ['window', 'window', 'post', 'lantern', 'door', 'chimney']
const TRIES = { parts: 36, tears: 40, bricks: 6, climbers: 8 }

export function stressHouse(seed: number): HouseRecipe {
  const r = seeded(seed), between = (a: number, b: number) => a + r() * (b - a), oneOf = <T,>(list: T[]) => list[(r() * list.length) | 0]
  const size = {
    width: between(...SIZES.width), depth: between(...SIZES.depth), height: between(...SIZES.height),
    rise: between(...SIZES.rise), eaves: between(...SIZES.eaves),
  }
  let recipe: HouseRecipe = { seed, size, colours: (seed % 2 ? SECOND_HOUSE : COTTAGE_RECIPE).colours, parts: {} }
  const offer = (more: Partial<HouseRecipe>) => {
    const next = { ...recipe, ...more }, fits = !houseProblems(next).length
    if (fits) recipe = next
    return fits
  }
  const long = (on: Side) => (on === 'front' || on === 'back' ? size.width : size.depth)
  const spot = (on: Side) => (r() - 0.5) * long(on)
  offer({ parts: { door: { kind: 'door', on: 'front', at: spot('front') * 0.5 } } })
  if (seed % 3) for (let i = 0; i < TRIES.tears; i++) {
    const at = spot('front'), wide = between(0.5, 1.6), rafters = [-0.5, 0, 0.5].map((x) => at + x * wide)
    if (offer({ tear: { at, down: between(1, 4), wide, tall: between(0.5, 1.6), rafters }, states: { roof: 'torn' } })) break
  }
  for (let i = 0; i < TRIES.parts; i++) {
    const kind = KINDS[i % KINDS.length], on = oneOf(SIDES), name = `${kind} ${i}`
    const part = kind === 'chimney' ? { kind, on: 'roof' as const, x: spot('front'), z: spot('right') } : { kind, on, at: spot(on) }
    offer({ parts: { ...recipe.parts, [name]: part }, states: { ...recipe.states, ...(kind === 'window' && r() < 0.4 ? { [name]: 'broken' } : {}) } })
  }
  for (let i = 0; i < TRIES.bricks; i++) {
    const on = oneOf(SIDES)
    offer({ bricks: { ...recipe.bricks, [`bricks ${i}`]: { on, at: spot(on), y: between(0.8, 2.6) } } })
  }
  for (let i = 0; i < TRIES.climbers; i++) {
    const on = oneOf<Side | 'roof'>([...SIDES, 'roof']), from = spot(on === 'roof' ? 'front' : on)
    const climber = { on, from, spread: between(0.3, 1.4), stems: 7, reach: between(2, 4.5), roses: between(0, 0.1) }
    offer({ climbers: { ...recipe.climbers, [`climber ${i}`]: climber } })
  }
  return recipe
}
