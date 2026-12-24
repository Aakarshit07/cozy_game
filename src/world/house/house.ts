import { mist } from '../mist'
import { assemble } from './assemble'
import { makeHeaps, makePaints } from './paints'
import type { HouseRecipe } from './recipe'
import { smokeFrom } from './roof'

export function makeHouse(recipe: HouseRecipe) {
  const paints = makePaints(recipe.colours), { house, group, lamps } = assemble(recipe, paints, makeHeaps())
  const { pane, lampGlass } = paints, { height } = recipe.size
  mist.uEaves.value = height + 0.2
  return {
    group, lampGlass, house,
    smoke: house.parts.filter((p) => p.kind === 'chimney').map(smokeFrom),
    update(wake: number, night: number) {
      pane.emissiveIntensity = wake * (0.05 + night * 0.95) * 2.1
      lampGlass.emissiveIntensity = wake * night * 3
      for (const lamp of lamps) lamp.intensity = wake * night * 15
    },
  }
}
