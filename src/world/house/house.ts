import type { Group } from 'three'
import { mist } from '../mist'
import { assemble, drawSection, sectionOf } from './assemble'
import { planHouse } from './check'
import { makeHeaps, makePaints } from './paints'
import type { HouseRecipe } from './recipe'
import { smokeFrom } from './roof'
import { hasQuirk } from './site'

const EAVES_ABOVE_WALL = 0.2
export type Swap = (from: Group, to: Group) => void

export function makeHouse(recipe: HouseRecipe, swap: Swap) {
  const paints = makePaints(recipe.colours, hasQuirk(recipe, 'weathered')), { site, sections } = assemble(recipe, paints, makeHeaps())
  const { pane, lampGlass } = paints
  mist.uEaves.value = recipe.size.height + EAVES_ABOVE_WALL
  return {
    group: site.group, lampGlass, site,
    section: (name: string) => sections.get(name)!,
    smoke: site.house.parts.filter((p) => p.kind === 'chimney').map(smokeFrom),
    state: (name: string) => site.house.part(name)?.state,
    set(name: string, state: string) {
      const next = { ...site.recipe, states: { ...site.recipe.states, [name]: state } }, house = planHouse(next), section = sectionOf(house.part(name)!)
      if (site.house.part(name)!.state === state) return
      Object.assign(site, { house, recipe: next })
      const old = sections.get(section)!, fresh = drawSection(site, section)
      sections.set(section, fresh)
      swap(old, fresh)
    },
    update(wake: number, night: number) {
      pane.emissiveIntensity = wake * (0.05 + night * 0.95) * 2.1
      lampGlass.emissiveIntensity = wake * night * 3
      for (const lamp of site.lamps) lamp.intensity = wake * night * 15
    },
  }
}
