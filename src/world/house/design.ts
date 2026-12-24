import { seeded } from '../../../engine/kit/index.ts'
import { COTTAGE_RECIPE, type Climber, type Colours, type HouseRecipe } from './recipe.ts'

type Bay = 'door' | 'window'
type Range = readonly [number, number]
export type Layout = { width: Range; front: Bay[]; back: Bay[] }

export const LAYOUTS: Record<string, Layout> = {
  'small home': { width: [5.6, 6.3], front: ['door', 'window'], back: ['window'] },
  'balanced home': { width: [7.7, 8.4], front: ['window', 'door', 'window'], back: ['window', 'window'] },
  'long home': { width: [7.7, 8.6], front: ['door', 'window', 'window'], back: ['window', 'window'] },
}

const { stones: SAND, moss, leaves } = COTTAGE_RECIPE.colours
const SLATE = ['#b7aca2', '#a59c98', '#c2b39c', '#9c979c', '#b3a591']
const CLAY = COTTAGE_RECIPE.colours.tiles, BLUE_TILES = ['#6f7f8c', '#61707f', '#7f8d95', '#5a6675', '#78868a']
const BARK = ['#8a6f58', '#7a6250', '#96795f', '#6f5a4b', '#84694f'], MOSSY = ['#7f8f72', '#728268', '#8b9a7c', '#677660', '#849074']
const PINK = COTTAGE_RECIPE.colours.roses, CREAM = ['#f4d58a', '#fbeccb', '#eebf6a', '#fff4e2'], LILAC = ['#b99ad0', '#d3bce2', '#a585c4', '#efe2f2']
export const PALETTES: Record<string, Colours> = {
  sky: { plaster: '#86b0c6', beam: '#7d5d43', wood: '#9a7450', door: '#a48260', stones: SAND, tiles: CLAY, moss, leaves, roses: PINK },
  honey: { plaster: '#e2cda4', beam: '#5f4a3a', wood: '#86684a', door: '#5f8279', stones: SLATE, tiles: BLUE_TILES, moss, leaves, roses: CREAM },
  rose: { plaster: '#dcb0a0', beam: '#6b4f3f', wood: '#8d6c50', door: '#6f8a72', stones: SAND, tiles: BARK, moss, leaves, roses: CREAM },
  sage: { plaster: '#a9ba95', beam: '#6a5140', wood: '#94714f', door: '#b98a4e', stones: SLATE, tiles: CLAY, moss, leaves, roses: PINK },
  milk: { plaster: '#ece2cf', beam: '#574537', wood: '#80634a', door: '#a5604f', stones: SLATE, tiles: MOSSY, moss, leaves, roses: PINK },
  heather: { plaster: '#b9acc4', beam: '#604b42', wood: '#8a6a50', door: '#667d95', stones: SAND, tiles: BLUE_TILES, moss, leaves, roses: LILAC },
}

const DEPTH: Range = [4.4, 5.2], HEIGHT: Range = [2.8, 3.1], STEEP: Range = [0.5, 0.58], EAVES: Range = [0.48, 0.6]
const ROOM = { door: 2.32, window: 2.08 }, CORNER = 0.42
const BY_DOOR = { lantern: 1.03, rose: 1 }
const CHIMNEY = { fromEnd: 1.25, behind: 0.8 }

export function inBays(bays: Bay[], length: number) {
  const used = bays.reduce((sum, b) => sum + ROOM[b], 0), gap = (length - 2 * CORNER - used) / (bays.length + 1)
  let at = -length / 2 + CORNER
  return bays.map((kind) => {
    const middle = at + gap + ROOM[kind] / 2
    at += gap + ROOM[kind]
    return { kind, at: middle }
  })
}

export function designHouse(seed: number): HouseRecipe {
  const r = seeded(seed), oneOf = <T,>(all: Record<string, T>) => Object.values(all)[(r() * Object.keys(all).length) | 0]
  const between = ([least, most]: Range) => least + r() * (most - least)
  const layout = oneOf(LAYOUTS), colours = oneOf(PALETTES), flip = r() < 0.5 ? -1 : 1, depth = between(DEPTH), width = between(layout.width)
  const size = { width, depth, height: between(HEIGHT), rise: depth * between(STEEP), eaves: between(EAVES) }
  const front = inBays(layout.front, width).map((b) => ({ ...b, at: b.at * flip })), door = front.find((b) => b.kind === 'door')!.at
  const inward = Math.abs(door) < 0.01 ? flip : -Math.sign(door), chimneySide = inward
  const parts: HouseRecipe['parts'] = {
    door: { kind: 'door', on: 'front', at: door },
    lantern: { kind: 'lantern', on: 'front', at: door + inward * BY_DOOR.lantern },
    chimney: { kind: 'chimney', on: 'roof', x: chimneySide * (width / 2 - CHIMNEY.fromEnd), z: -CHIMNEY.behind },
    'left window': { kind: 'window', on: 'left', at: 0 },
    'right window': { kind: 'window', on: 'right', at: 0 },
  }
  front.filter((b) => b.kind === 'window').forEach((b, i) => { parts[`front window ${i + 1}`] = { ...b, on: 'front' } })
  inBays(layout.back, width).forEach((b, i) => { parts[`back window ${i + 1}`] = { ...b, on: 'back' } })
  if (layout.back.length === 2) parts['back post'] = { kind: 'post', on: 'back', at: 0 }

  const climbers: Record<string, Climber> = {
    'door rose': { on: 'front', from: door - inward * BY_DOOR.rose, spread: -inward * 0.1, stems: 4, reach: 2.2, roses: 0.12, neat: true },
  }
  if (r() < 0.7) climbers['side ivy'] = { on: chimneySide > 0 ? 'right' : 'left', from: -depth / 2 + 0.15, spread: 0.7, stems: 7, reach: 3.4, roses: 0.03, neat: true }
  return { seed, size, colours, parts, climbers }
}
