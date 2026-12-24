import { isLong, type House, type Part, type Side } from '../../../engine/kit/index.ts'

export const WALL = 0.2, FLOOR = 0.12
export const STEP = { wide: 1.7, tall: 0.18, deep: 0.72, y: 0.06, out: 0.5 }
export const DOORWAY = { wide: 1.12, tall: 1.96, y: 0.08 }
export const GLASS = { wide: 0.92, tall: 0.86, y: 1.55, out: 0.03 }

export type Opening = { name: string; kind: 'door' | 'window'; at: number; wide: number; from: number; to: number }
export type Box = { x0: number; x1: number; z0: number; z1: number }

export const acrossOf = (wall: Part, p: { x: number; z: number }) =>
  Math.cos(wall.turn) * (p.x - wall.x) - Math.sin(wall.turn) * (p.z - wall.z)

export function openingsOf(house: House, side: Side): Opening[] {
  const wall = house.part(`${side} wall`)!
  return house.parts.filter((p) => p.side === side && (p.kind === 'door' || p.kind === 'window')).map((p) => {
    const at = acrossOf(wall, p), { name } = p
    return p.kind === 'door'
      ? { name, kind: 'door' as const, at, wide: DOORWAY.wide, from: 0, to: DOORWAY.y + DOORWAY.tall }
      : { name, kind: 'window' as const, at, wide: GLASS.wide, from: GLASS.y - GLASS.tall / 2, to: GLASS.y + GLASS.tall / 2 }
  }).sort((a, b) => a.at - b.at)
}

export function isOpen(o: Opening, u: number, y: number) {
  const half = o.wide / 2, x = Math.abs(u - o.at)
  if (x >= half || y < o.from || y >= o.to) return false
  return o.kind === 'window' || y < o.to - half || Math.hypot(x, y - (o.to - half)) < half
}

export const slabLength = ({ size }: House, side: Side) => (isLong(side) ? size.width : size.depth - 2 * WALL)

const rise = (past: number, edge = 0.12) => { const t = Math.min(1, Math.max(0, 1 - past / edge)); return t * t * (3 - 2 * t) }
export function floorOf({ size: { width, depth }, parts }: Pick<House, 'size' | 'parts'>) {
  const doors = parts.filter((p) => p.kind === 'door'), step = STEP.y + STEP.tall / 2
  return (x: number, z: number) => {
    let top = FLOOR * rise(Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2))
    for (const d of doors) {
      const s = Math.sin(d.turn), c = Math.cos(d.turn), across = c * (x - d.x) - s * (z - d.z), out = s * (x - d.x) + c * (z - d.z)
      top = Math.max(top, step * rise(Math.max(Math.abs(across) - STEP.wide / 2, Math.abs(out - STEP.out) - STEP.deep / 2)))
    }
    return top
  }
}
