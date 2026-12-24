import * as THREE from 'three'
import { BLOCK } from '../bits.ts'
import { planHouse } from './check.ts'
import { climbers } from './climbers.ts'
import { door, doorLeaf, lantern, looseShutter, window } from './openings.ts'
import type { Part } from '../../../engine/kit/index.ts'
import type { HouseRecipe } from './recipe.ts'
import { chimney, cover, edges } from './roof.ts'
import type { Draw, Heaps, Paints, Site } from './site.ts'
import { bareBricks, corner, post, shell, wall } from './walls.ts'

const DRAW: Record<string, Draw> = { wall, corner, roof: edges, chimney, door, lantern, window, post }
const CHANGING: Record<string, Draw> = { roof: cover, window: looseShutter, door: doorLeaf }
const ALONE = new Set(['door'])
export const sectionOf = (part: Part) => (ALONE.has(part.kind) ? part.name : part.kind)

export function assemble(recipe: HouseRecipe, paints: Paints, heaps: Heaps) {
  const site: Site = { house: planHouse(recipe), recipe, group: new THREE.Group(), paints, heaps, lamps: [] }
  shell(site)
  for (const part of site.house.parts) DRAW[part.kind](site, part)
  bareBricks(site)
  climbers(site)
  const { stones, leaves, vine, stems, roses } = heaps
  site.group.add(stones.build(BLOCK), leaves.build(), vine.build(), stems.build(), roses.build(false))
  const sections = new Map(changingSections(site).map((name) => [name, drawSection(site, name)]))
  site.group.add(...sections.values())
  return { site, sections }
}

const changingSections = ({ house }: Site) => [...new Set(house.parts.filter((p) => p.kind in CHANGING).map(sectionOf))]

export function drawSection(site: Site, name: string) {
  const group = new THREE.Group(), tiles = site.heaps.tiles.empty()
  for (const part of site.house.parts) if (part.kind in CHANGING && sectionOf(part) === name) CHANGING[part.kind]({ ...site, group, heaps: { ...site.heaps, tiles } }, part)
  if (tiles.count) {
    group.add(tiles.build(BLOCK))
    site.heaps.tiles = tiles
  }
  group.userData.changes = true
  return group
}
