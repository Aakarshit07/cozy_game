import type * as THREE from 'three'
import type { House, Part } from '../../../engine/kit/index.ts'
import type { Bits } from '../bits.ts'
import type { HouseRecipe, QUIRKS } from './recipe.ts'

export type Paint =
  | 'plaster' | 'beam' | 'wood' | 'door' | 'iron' | 'brass' | 'groove' | 'clay' | 'step' | 'mat' | 'boards' | 'pane' | 'lead' | 'lampGlass'
export type Paints = Record<Paint, THREE.Material>
export type Heap = 'stones' | 'tiles' | 'leaves' | 'vine' | 'stems' | 'roses'
export type Heaps = Record<Heap, Bits>
export type Site = {
  house: House; recipe: HouseRecipe; group: THREE.Group; paints: Paints; heaps: Heaps; lamps: THREE.PointLight[]
}
export type Draw = (site: Site, part: Part) => void

const TUCK = { deep: 0.24, more: 0.09 }
export const hasQuirk = (recipe: HouseRecipe, quirk: (typeof QUIRKS)[number]) => !!recipe.quirks?.includes(quirk)
export const tuckOf = (recipe: HouseRecipe) =>
  (hasQuirk(recipe, 'beams through the tiles') ? 0 : (TUCK.deep * recipe.size.rise) / recipe.size.depth + TUCK.more)
