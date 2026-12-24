import type * as THREE from 'three'
import type { House, Part } from '../../../engine/kit/index.ts'
import type { Bits } from '../bits.ts'
import type { HouseRecipe } from './recipe.ts'

export type Paint = 'plaster' | 'beam' | 'wood' | 'door' | 'iron' | 'brass' | 'groove' | 'clay' | 'step' | 'mat' | 'boards' | 'pane' | 'lead' | 'lampGlass'
export type Paints = Record<Paint, THREE.Material>
export type Heap = 'stones' | 'tiles' | 'leaves' | 'vine' | 'stems' | 'roses'
export type Heaps = Record<Heap, Bits>
export type Site = { house: House; recipe: HouseRecipe; group: THREE.Group; paints: Paints; heaps: Heaps; lamps: THREE.PointLight[] }
export type Draw = (site: Site, part: Part) => void
