import * as THREE from 'three'
import { BLOCK } from '../bits.ts'
import { planHouse } from './check.ts'
import { climbers } from './climbers.ts'
import { door, lantern, looseShutter, window } from './openings.ts'
import type { HouseRecipe } from './recipe.ts'
import { boards, chimney, cover } from './roof.ts'
import type { Draw, Heaps, Paints, Site } from './site.ts'
import { bareBricks, corner, post, shell, wall } from './walls.ts'

const DRAW: Record<string, Draw> = { wall, corner, roof: boards, chimney, door, lantern, window, post }
const CHANGING: Record<string, Draw> = { roof: cover, window: looseShutter }

export function assemble(recipe: HouseRecipe, paints: Paints, heaps: Heaps) {
  const site: Site = { house: planHouse(recipe), recipe, group: new THREE.Group(), paints, heaps, lamps: [] }
  shell(site)
  for (const part of site.house.parts) DRAW[part.kind](site, part)
  bareBricks(site)
  climbers(site)
  const { stones, leaves, vine, stems, roses } = heaps
  site.group.add(stones.build(BLOCK), leaves.build(), vine.build(), stems.build(), roses.build(false))
  const sections = new Map(Object.keys(CHANGING).map((kind) => [kind, drawSection(site, kind)]))
  site.group.add(...sections.values())
  return { site, sections }
}

export function drawSection(site: Site, kind: string) {
  const group = new THREE.Group(), tiles = site.heaps.tiles.empty()
  for (const part of site.house.parts) if (part.kind === kind) CHANGING[kind]({ ...site, group, heaps: { ...site.heaps, tiles } }, part)
  if (tiles.count) {
    group.add(tiles.build(BLOCK))
    site.heaps.tiles = tiles
  }
  group.userData.changes = true
  return group
}
