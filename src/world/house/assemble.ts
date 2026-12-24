import * as THREE from 'three'
import { BLOCK } from '../bits.ts'
import { climbers } from './climbers.ts'
import { door, lantern, window } from './openings.ts'
import { kit, type HouseRecipe } from './recipe.ts'
import { chimney, roof } from './roof.ts'
import type { Draw, Heaps, Paints, Site } from './site.ts'
import { bareBricks, corner, post, shell, wall } from './walls.ts'

const DRAW: Record<string, Draw> = { wall, corner, roof, chimney, door, lantern, window, post }

export function assemble(recipe: HouseRecipe, paints: Paints, heaps: Heaps): Site {
  const site: Site = { house: kit.plan(recipe), recipe, group: new THREE.Group(), paints, heaps, lamps: [] }
  shell(site)
  for (const part of site.house.parts) DRAW[part.kind](site, part)
  bareBricks(site)
  climbers(site)
  const { stones, tiles, leaves, vine, stems, roses } = heaps
  site.group.add(stones.build(BLOCK), tiles.build(BLOCK), leaves.build(), vine.build(), stems.build(), roses.build(false))
  return site
}
