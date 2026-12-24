import type { HouseRecipe } from '../src/world/house/recipe.ts'

export const SECOND_HOUSE: HouseRecipe = {
  seed: 12,
  size: { width: 8.2, depth: 5, height: 2.75, rise: 3.4, eaves: 0.6 },
  parts: {
    door: { kind: 'door', on: 'front', at: -1.9 },
    lantern: { kind: 'lantern', on: 'front', at: -2.95 },
    'middle window': { kind: 'window', on: 'front', at: 0.4 },
    'end window': { kind: 'window', on: 'front', at: 2.6 },
    'front post': { kind: 'post', on: 'front', at: -0.84 },
    'right window': { kind: 'window', on: 'right', at: 0.6 },
    'left window': { kind: 'window', on: 'left', at: -0.4 },
    'back door': { kind: 'door', on: 'back', at: 2 },
    'back window': { kind: 'window', on: 'back', at: -1.4 },
    'kitchen chimney': { kind: 'chimney', on: 'roof', x: 2.6, z: -0.7 },
    'bedroom chimney': { kind: 'chimney', on: 'roof', x: -3.1, z: -0.5 },
  },
  colours: {
    plaster: '#e2cda4', beam: '#5f4a3a', wood: '#86684a', door: '#5f8279',
    stones: ['#b7aca2', '#a59c98', '#c2b39c', '#9c979c', '#b3a591'],
    tiles: ['#6f7f8c', '#61707f', '#7f8d95', '#5a6675', '#78868a'],
    moss: ['#7d8a66', '#8c9670', '#6f7f5e'],
    leaves: ['#5f8a50', '#739c56', '#527c54', '#87a95e'],
    roses: ['#f4d58a', '#fbeccb', '#eebf6a', '#fff4e2'],
  },
  bricks: {
    'bricks over the windows': { on: 'front', at: 1.5, y: 2.35 },
    'bricks at the back': { on: 'back', at: 0.3, y: 1.6 },
  },
  climbers: {
    'door rose': { on: 'front', from: -0.85, spread: 0.3, stems: 7, reach: 2.6, roses: 0.12 },
    'corner rose': { on: 'front', from: 3.7, spread: 0.3, stems: 6, reach: 2.6, roses: 0.08 },
    'right ivy': { on: 'right', from: -2.2, spread: 1.6, stems: 10, reach: 4.6, roses: 0.04 },
    'back ivy': { on: 'back', from: -3.9, spread: 1.2, stems: 10, reach: 2.7, roses: 0.03 },
    'roof ivy': { on: 'roof', from: 3, spread: 1.4, stems: 8, reach: 2.6, roses: 0.02 },
  },
}
