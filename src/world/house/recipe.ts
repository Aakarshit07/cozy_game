import { createKit, type Recipe, type Side } from '../../../engine/kit/index.ts'

export type Colours = {
  plaster: string; beam: string; wood: string; door: string
  stones: string[]; tiles: string[]; moss: string[]; leaves: string[]; roses: string[]
}
export type Tear = { at: number; down: number; wide: number; tall: number; rafters: number[] }
export type Bricks = { on: Side; at: number; y: number; tight?: boolean }
export type Climber = { on: Side | 'roof'; from: number; spread: number; stems: number; reach: number; roses: number }
export const QUIRKS = ['beams through the tiles', 'long rafters', 'straight chimney'] as const
export type HouseRecipe = Recipe & {
  colours: Colours
  bricks?: Record<string, Bricks>
  climbers?: Record<string, Climber>
  tear?: Tear
  quirks?: (typeof QUIRKS)[number][]
}

export const kit = createKit({
  limits: { width: [5, 9], depth: [4, 6], height: [2.7, 3.6], rise: [1.8, 3.6], eaves: [0.4, 0.7] },
  gap: 0.08,
  corner: 0.42,
  kinds: {
    door: { on: 'wall', width: 1.72, from: 0, to: 2.36, hole: { width: 1.72, from: 0, to: 2.2 } },
    window: { on: 'wall', width: 1.34, spread: 2.08, from: 0.75, to: 2.22, hole: { width: 1.24, from: 0.75, to: 2.12 } },
    post: { on: 'wall', width: 0.17, from: 0.7, to: 2.7 },
    lantern: { on: 'wall', width: 0.16, from: 1.7, to: 2.12 },
    chimney: { on: 'roof', width: 0.865, depth: 0.865, spread: 1.12, sunk: 0.25, above: 0.7 },
  },
  states: { roof: ['whole', 'torn'], window: ['whole', 'broken'] },
})

const COTTAGE_SEEDS = {
  'front wall': 77, 'right wall': -1925812133, 'left wall': 1267002214, 'back wall': 1740650290, 'back left corner': 1134874317,
  'front left corner': 119391465, 'back right corner': -896091387, 'front right corner': -1911574239,
  'bricks by the post': 1191286, 'bricks by the door': 1102087, door: -663055499, 'door ivy': 923583248, roof: -854879090,
  chimney: 470576008, 'bench window': -1639483493, 'pot window': 860884784, 'right window': -1565549905,
  'log window': -832806244, 'corner ivy': 467831890, 'lantern rose': 462671681, 'door rose': -350995189, 'left ivy': 949642945,
  'right ivy': -1630147156, 'roof ivy': -504678628,
}

export const COTTAGE_RECIPE: HouseRecipe = {
  seed: 77,
  size: { width: 6.4, depth: 4.6, height: 3.05, rise: 2.6, eaves: 0.55 },
  parts: {
    door: { kind: 'door', on: 'front', at: 0.6 },
    lantern: { kind: 'lantern', on: 'front', at: -0.42 },
    'bench window': { kind: 'window', on: 'front', at: -2.1, tight: true },
    'pot window': { kind: 'window', on: 'front', at: 2.3, tight: true },
    'right window': { kind: 'window', on: 'right', at: 0, hole: { width: 1.32 } },
    'log window': { kind: 'window', on: 'left', at: 0.2, hole: { at: 0, width: 1.32 } },
    'front post': { kind: 'post', on: 'front', at: -1.05 },
    'back post': { kind: 'post', on: 'back', at: -1.05 },
    chimney: { kind: 'chimney', on: 'roof', x: -1.9, z: -0.85 },
  },
  quirks: ['beams through the tiles', 'long rafters', 'straight chimney'],
  states: { roof: 'torn', 'bench window': 'broken' },
  tear: { at: 1.9138, down: 1.885, wide: 0.8534, tall: 1.2316, rafters: [1.45, 1.95, 2.45] },
  colours: {
    plaster: '#86b0c6', beam: '#7d5d43', wood: '#9a7450', door: '#a48260',
    stones: ['#d6c08c', '#c4ae82', '#b9a9a4', '#d0b683', '#aba0aa', '#c9b592'],
    tiles: ['#ab7560', '#9c6454', '#b98670', '#8f5c50', '#b07c68', '#a4705f', '#8d6a60'],
    moss: ['#8c8f64', '#7c8560', '#9a9068'],
    leaves: ['#5f8a50', '#739c56', '#527c54', '#87a95e'],
    roses: ['#ec7688', '#f3a0a2', '#e2566f', '#f7c3b4'],
  },
  bricks: {
    'bricks by the post': { on: 'front', at: -0.55, y: 2, tight: true },
    'bricks by the door': { on: 'front', at: 1.55, y: 0.98, tight: true },
  },
  climbers: {
    'corner ivy': { on: 'front', from: -3.15, spread: 0.5, stems: 7, reach: 2.7, roses: 0.035 },
    'lantern rose': { on: 'front', from: -0.77, spread: 0.3, stems: 6, reach: 2.6, roses: 0.1 },
    'door rose': { on: 'front', from: 1.46, spread: 0.12, stems: 4, reach: 2.3, roses: 0.1 },
    'left ivy': { on: 'left', from: 1.9, spread: -2.4, stems: 10, reach: 4.4, roses: 0.02 },
    'right ivy': { on: 'right', from: -1.9, spread: 1.5, stems: 8, reach: 4, roses: 0.05 },
    'roof ivy': { on: 'roof', from: -3.55, spread: 0.9, stems: 7, reach: 2.6, roses: 0.02 },
  },
  seeds: COTTAGE_SEEDS,
}
