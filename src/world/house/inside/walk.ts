import { SIDES, isLong, type House } from '../../../../engine/kit/index.ts'
import { DOORWAY, WALL, openingsOf, type Box } from '../measure.ts'
import { insideOf, rightward } from './room.ts'

export type Spot = { x: number; z: number }
type Solid = Box & { round?: boolean }
const APART = { side: 0.15, front: 0.2 }, ROUNDS = 6, CELL = 0.12, WEDGED = 0.03

export const isInside = ({ size: { width, depth } }: Pick<House, 'size'>, p: Spot) => Math.abs(p.x) < (width - WALL) / 2 && Math.abs(p.z) < (depth - WALL) / 2

export function wallBoxes(house: House, open: ReadonlySet<string>): Box[] {
  const { width, depth } = house.size, inside = insideOf(house), x = width / 2 + APART.side, z = depth / 2 + APART.front
  return SIDES.flatMap((side) => {
    const reach = isLong(side) ? x : z, cuts = openingsOf(house, side).filter((o) => o.kind === 'door' && open.has(o.name)).map((o) => -rightward(side) * o.at).sort((a, b) => a - b)
    const ends = [-reach, ...cuts.flatMap((c) => [c - DOORWAY.wide / 2, c + DOORWAY.wide / 2]), reach], out: Box[] = []
    for (let i = 0; i < ends.length; i += 2) out.push(
      side === 'front' ? { x0: ends[i], x1: ends[i + 1], z0: inside.z1, z1: z } : side === 'back' ? { x0: ends[i], x1: ends[i + 1], z0: -z, z1: inside.z0 }
      : side === 'left' ? { x0: -x, x1: inside.x0, z0: ends[i], z1: ends[i + 1] } : { x0: inside.x1, x1: x, z0: ends[i], z1: ends[i + 1] })
    return out
  })
}

function push(p: Spot, b: Solid, r: number) {
  if (b.round) return pushRound(p, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, r + (b.x1 - b.x0) / 2)
  const x = Math.min(b.x1, Math.max(b.x0, p.x)), z = Math.min(b.z1, Math.max(b.z0, p.z))
  if (x !== p.x || z !== p.z) return pushRound(p, x, z, r)
  const ways = [[b.x0 - r - p.x, 0], [b.x1 + r - p.x, 0], [0, b.z0 - r - p.z], [0, b.z1 + r - p.z]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))
  p.x += ways[0][0]
  p.z += ways[0][1]
  return true
}
function pushRound(p: Spot, x: number, z: number, r: number) {
  const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz)
  if (d >= r - 1e-9) return false
  const k = d > 1e-6 ? r / d : 0
  p.x = k ? x + dx * k : x + r
  p.z = k ? z + dz * k : z
  return true
}

function deep(p: Spot, b: Solid, r: number) {
  const round = b.round ? (b.x1 - b.x0) / 2 : 0, x = b.round ? (b.x0 + b.x1) / 2 : Math.min(b.x1, Math.max(b.x0, p.x)), z = b.round ? (b.z0 + b.z1) / 2 : Math.min(b.z1, Math.max(b.z0, p.z))
  return r + round - Math.hypot(p.x - x, p.z - z)
}

function standingPlaces(house: House, solid: Solid[], r: number) {
  const free = (p: Spot) => solid.every((b) => deep(p, b, r) <= 0), seen = new Set<string>(), found: Spot[] = []
  const next = house.parts.filter((p) => p.kind === 'door').map((d) => doorSpots(house, d.name).in)
  for (let p = next.pop(); p; p = next.pop()) {
    const key = `${Math.round(p.x / CELL)},${Math.round(p.z / CELL)}`
    if (seen.has(key) || !free(p)) continue
    seen.add(key)
    found.push(p)
    next.push({ x: p.x + CELL, z: p.z }, { x: p.x - CELL, z: p.z }, { x: p.x, z: p.z + CELL }, { x: p.x, z: p.z - CELL })
  }
  return found
}
const nearest = (all: Spot[], p: Spot) => all.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a), all[0] ?? p)

export function makeWalk(house: House, furniture: Solid[], r = 0.3) {
  const { width, depth } = house.size, near = Math.max(APART.side, APART.front) + r
  let open = new Set<string>(), walls = wallBoxes(house, open)
  const places = standingPlaces(house, [...walls, ...furniture], r)
  return {
    get open() { return open as ReadonlySet<string> },
    setOpen(name: string, to: boolean) {
      open = new Set(open)
      if (to) open.add(name)
      else open.delete(name)
      walls = wallBoxes(house, open)
    },
    keep(p: Spot) {
      if (Math.abs(p.x) > width / 2 + near || Math.abs(p.z) > depth / 2 + near) return
      const within = isInside(house, p)
      for (let i = 0; i < ROUNDS; i++) {
        let moved = false
        if (within) for (const f of furniture) moved = push(p, f, r) || moved
        for (const w of walls) moved = push(p, w, r) || moved
        if (!moved) break
      }
      if (!within || open.size) return
      const wedged = [...furniture, ...walls].some((b) => deep(p, b, r) > WEDGED)
      if (wedged || !isInside(house, p)) Object.assign(p, nearest(places, p))
    },
  }
}
export type Walk = ReturnType<typeof makeWalk>

const STAND = { out: 0.78, in: 0.85 }
export function doorSpots(house: House, name: string) {
  const d = house.part(name)!, s = Math.sin(d.turn), c = Math.cos(d.turn), at = (out: number) => ({ x: d.x + s * out, z: d.z + c * out })
  return { out: at(STAND.out), in: at(-WALL - STAND.in), door: at(0) }
}
const PATIENCE = 3, ARRIVED = 0.14, SWING = 0.3
export type Way = 'in' | 'out'
type Passage = { to: Way; step: 'near' | 'through'; time: number }

export function makePassage(walk: Walk, house: House, name: string, onDoor: (state: 'open' | 'shut') => void) {
  const spots = doorSpots(house, name), other = (w: Way): Way => (w === 'in' ? 'out' : 'in')
  let now: Passage | null = null
  const turn = (state: 'open' | 'shut') => { walk.setOpen(name, state === 'open'); onDoor(state) }
  return {
    spots,
    get now() { return now as Readonly<Passage> | null },
    start(to: Way) { now ??= { to, step: 'near', time: 0 } },
    lead(dt: number, p: Spot) {
      if (!now) return null
      const goal = spots[now.step === 'near' ? other(now.to) : now.to]
      now.time += dt
      if (now.time > PATIENCE) Object.assign(p, goal)
      const x = goal.x - p.x, z = goal.z - p.z, left = Math.hypot(x, z)
      if (left < ARRIVED) {
        if (now.step === 'near') { turn('open'); now = { ...now, step: 'through', time: 0 } }
        else { turn('shut'); now = null }
        return { x: 0, z: 0, amount: 0 }
      }
      if (now.step === 'through' && now.time < SWING) return { x: 0, z: 0, amount: 0 }
      return { x: x / left, z: z / left, amount: Math.min(1, 0.25 + left) }
    },
  }
}
