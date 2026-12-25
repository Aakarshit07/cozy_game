import { SIDES, isLong, type House, type Side } from '../../../../engine/kit/index.ts'
import { DOORWAY, WALL, acrossOf, openingsOf, type Box } from '../measure.ts'

export type Placed =
  | { kind: string; on: Side; at: number; wide?: number; basin?: number; pans?: number }
  | { kind: string; x: number; z: number; turn?: number }
export type Room = Record<string, Placed>
export type Size = { wide: number; deep: number; tall: number; round?: boolean; step?: number }

export const SIZES: Record<string, Size> = {
  fireplace: { wide: 1.6, deep: 0.62, tall: 3, step: 0.3 },
  bed: { wide: 1.16, deep: 2.06, tall: 1.12 },
  worktop: { wide: 2.4, deep: 0.62, tall: 0.88 },
  table: { wide: 1.04, deep: 1.04, tall: 0.74, round: true },
  nightstand: { wide: 0.42, deep: 0.42, tall: 0.56 },
  pegs: { wide: 0.7, deep: 0.16, tall: 1.5 },
  picture: { wide: 0.5, deep: 0.05, tall: 1.5 },
  stool: { wide: 0.4, deep: 0.4, tall: 0.45, round: true },
}

export const COTTAGE_ROOM: Room = {
  fireplace: { kind: 'fireplace', on: 'back', at: -1.9 },
  bed: { kind: 'bed', on: 'right', at: -1.49 },
  kitchen: { kind: 'worktop', on: 'right', at: 0.84, wide: 2.5, basin: 0, pans: 1.36 },
  nightstand: { kind: 'nightstand', on: 'right', at: -0.665 },
  picture: { kind: 'picture', on: 'back', at: -0.6 },
  pegs: { kind: 'pegs', on: 'back', at: 0.42 },
  'other bed': { kind: 'bed', on: 'left', at: 1.42 },
  table: { kind: 'table', x: -2.34, z: 0.18 },
  'fire stool': { kind: 'stool', x: -1.44, z: 0.38 },
  'window stool': { kind: 'stool', x: -2.72, z: -0.62 },
}

export const rightward = (side: Side) => (side === 'right' || side === 'back' ? 1 : -1)
export const insideOf = ({ size: { width, depth } }: Pick<House, 'size'>): Box => ({ x0: WALL - width / 2, x1: width / 2 - WALL, z0: WALL - depth / 2, z1: depth / 2 - WALL })
export const sizeOf = (p: Placed) => ({ ...SIZES[p.kind], ...('on' in p && p.wide ? { wide: p.wide } : {}) })

export function boxOf(house: House, p: Placed): Box {
  const { wide, deep, step = 0 } = sizeOf(p), inside = insideOf(house)
  if (!('on' in p)) {
    const turned = Math.abs(Math.sin(p.turn ?? 0)) > 0.7, w = (turned ? deep : wide) / 2, d = (turned ? wide : deep) / 2
    return { x0: p.x - w, x1: p.x + w, z0: p.z - d, z1: p.z + d }
  }
  const a = p.at - wide / 2, b = p.at + wide / 2, out = deep + step
  if (p.on === 'back') return { x0: a, x1: b, z0: inside.z0, z1: inside.z0 + out }
  if (p.on === 'front') return { x0: a, x1: b, z0: inside.z1 - out, z1: inside.z1 }
  return p.on === 'left' ? { x0: inside.x0, x1: inside.x0 + out, z0: a, z1: b } : { x0: inside.x1 - out, x1: inside.x1, z0: a, z1: b }
}

const over = (a: Box, b: Box) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.z0 < b.z1 - 1e-6 && b.z0 < a.z1 - 1e-6

const middle = ({ x0, x1, z0, z1 }: Box) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2 })
function meet(a: { p: Placed; box: Box }, b: { p: Placed; box: Box }) {
  if (!over(a.box, b.box)) return false
  if (!sizeOf(a.p).round || !sizeOf(b.p).round) return true
  const m = middle(a.box), n = middle(b.box)
  return Math.hypot(m.x - n.x, m.z - n.z) < (a.box.x1 - a.box.x0 + b.box.x1 - b.box.x0) / 2
}

function doorways(house: House): Box[] {
  const inside = insideOf(house), room = 1.1, half = DOORWAY.wide / 2 + 0.1
  return house.parts.filter((p) => p.kind === 'door').map(({ side, x, z }) => (isLong(side!)
    ? { x0: x - half, x1: x + half, z0: side === 'front' ? inside.z1 - room : inside.z0, z1: side === 'front' ? inside.z1 : inside.z0 + room }
    : { z0: z - half, z1: z + half, x0: side === 'right' ? inside.x1 - room : inside.x0, x1: side === 'right' ? inside.x1 : inside.x0 + room }))
}

export function roomProblems(house: House, room: Room): string[] {
  const inside = insideOf(house), ways = doorways(house), list = Object.entries(room)
  const wrong = list.filter(([, p]) => !Object.hasOwn(SIZES, p.kind)).map(([name, p]) => `${name} is an unknown kind of furniture: ${p.kind}`)
  if (wrong.length) return wrong
  const boxes = list.map(([name, p]) => ({ name, p, box: boxOf(house, p) }))
  return boxes.flatMap(({ name, p, box }, i) => [
    ...([box.x0, box.x1, box.z0, box.z1].every(Number.isFinite) ? [] : [`${name} has no place`]),
    ...(box.x0 < inside.x0 - 1e-6 || box.x1 > inside.x1 + 1e-6 || box.z0 < inside.z0 - 1e-6 || box.z1 > inside.z1 + 1e-6 ? [`${name} is outside the room`] : []),
    ...(ways.some((w) => over(w, box)) ? [`${name} blocks a door`] : []),
    ...(hidesWindow(house, p) ? [`${name} stands before a window`] : []),
    ...boxes.slice(i + 1).filter((b) => meet(b, { p, box })).map((b) => `${name} and ${b.name} are in the same place`),
  ])
}

function hidesWindow(house: House, p: Placed) {
  if (!('on' in p) || !SIDES.includes(p.on)) return false
  const { wide, tall } = sizeOf(p), wall = house.part(`${p.on} wall`)!, at = acrossOf(wall, isLong(p.on) ? { x: p.at, z: wall.z } : { x: wall.x, z: p.at })
  return openingsOf(house, p.on).some((o) => o.from < tall && Math.abs(o.at - at) < (o.wide + wide) / 2)
}
