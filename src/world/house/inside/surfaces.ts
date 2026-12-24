import * as THREE from 'three'
import { SIDES, courses, isLong, place, type House, type Part, type Side } from '../../../../engine/kit/index.ts'
import { Bits, box, mesh, pick } from '../../bits.ts'
import { DOORWAY, FLOOR, GLASS, WALL, openingsOf, type Opening } from '../measure.ts'
import { doorFrame, windowFrame } from '../openings.ts'
import type { HouseRecipe, Tear } from '../recipe.ts'
import { tearSpan } from '../roof.ts'
import { wallPlate, wallSlab } from '../shell.ts'
import type { RoomPaints } from './paints.ts'
import { insideOf } from './room.ts'

export type Face = { name: string; group: THREE.Group; from: THREE.Vector3; into: THREE.Vector3 }
export type Build = { house: House; recipe: HouseRecipe; paints: RoomPaints; busy: (side: Side, x: number) => boolean }

const SKIN = 0.015, INNER = { from: 0.03, to: WALL + SKIN, tighter: 0.01 }
const TIMBER = ['#9a7850', '#8f6f4b', '#a5835a'], OAK = ['#d2ad7e', '#c8a272', '#d9b688', '#cda87a', '#bf9869'], PINE = ['#a98259', '#9e784f', '#b38c62', '#a27c55']
const STONE = ['#d6c08c', '#c4ae82', '#b9a9a4', '#d0b683', '#aba0aa', '#c9b592']
const POST = { wide: 0.17, deep: 0.13, apart: 1.45, clear: 0.24 }
const PLATE = { tall: 0.19, deep: 0.17 }, SKIRT = { tall: 0.17, deep: 0.05 }
const SILL = { wide: 1.26, tall: 0.07, deep: 0.3 }
const CEILING = { tall: [0.27, 0.07], long: [1.5, 1.3], thick: 0.035, lift: -0.045, gap: 0.012 } as const
const RAFTER = { apart: 0.66, wide: 0.11, deep: 0.13, lift: -0.13 }, PURLIN = { thick: 0.15, lift: -0.27, down: 0.5 }
const PLANK = { tall: [0.23, 0.1], long: [1.5, 1.5], thick: 0.06, gap: 0.012 } as const
const FOUNDATION = { tall: 0.34, deep: 0.36, wide: [0.36, 0.3], top: 0.1 } as const

export const innerTop = ({ size, roof }: House) => roof.heightAt(size.depth / 2 - WALL - SKIN)
export const innerLength = ({ size }: House, side: Side) => (isLong(side) ? size.width : size.depth) - 2 * WALL

export function againstWall(house: House, side: Side) {
  const wall = house.part(`${side} wall`)!, g = new THREE.Group(), p = place(wall, 0, -(WALL + SKIN))
  g.position.set(p.x, 0, p.z)
  g.rotation.y = wall.turn + Math.PI
  return g
}

export function wallFace(b: Build, side: Side): Face {
  const { house, paints } = b, wall = house.part(`${side} wall`)!, group = new THREE.Group(), on = againstWall(house, side)
  group.add(mesh(wallSlab(house, side, INNER), paints.plaster), on)
  if (isLong(side)) group.add(mesh(wallPlate(house, side, { ...INNER, to: WALL }), paints.plaster))
  timbers(b, side, on)
  for (const o of openingsOf(house, side)) {
    if (o.kind === 'window') windowInside(on, o, paints)
    else on.add(sheer(mesh(doorFrame(WALL + 0.08, 0.025), paints.tint(TIMBER[0]), -o.at, 0, -WALL - 0.02)))
  }
  const into = new THREE.Vector3(-Math.sin(wall.turn), 0, -Math.cos(wall.turn))
  return { name: side, group, from: new THREE.Vector3(on.position.x, 0, on.position.z), into }
}

export function leafBack({ tint }: RoomPaints) {
  const on = new THREE.Group(), middle = DOORWAY.wide / 2, z = -0.035, slant = mesh(box(0.13, 1.02, 0.035, 0.012, 1), tint(TIMBER[1]), middle, 0.98, z)
  for (const x of [-0.33, -0.11, 0.11, 0.33]) on.add(sheer(mesh(new THREE.BoxGeometry(0.014, 1.72 - Math.abs(x) * 0.4, 0.012), tint('#6f4e33'), middle + x, 0.98, -0.021)))
  for (const y of [0.48, 1.44]) on.add(mesh(box(0.92, 0.14, 0.04, 0.014, 1), tint(TIMBER[1]), middle, y, z))
  slant.rotation.z = -0.66
  on.add(slant, mesh(box(0.05, 0.09, 0.07, 0.015, 1), tint('#4d4a4c'), middle + 0.4, 1, z))
  return on
}

function sheer(m: THREE.Mesh) {
  m.castShadow = false
  return m
}

function timbers({ house, paints: { tint }, busy }: Build, side: Side, on: THREE.Group) {
  const r = house.random(`${side} timbers`), long = innerLength(house, side), top = innerTop(house), openings = openingsOf(house, side)
  const free = (x: number, room: number) => !openings.some((o) => Math.abs(x + o.at) < o.wide / 2 + room) && !busy(side, x)
  const upright = (x: number, high = top) => {
    const m = mesh(box(POST.wide, high - FLOOR, POST.deep, 0.035, 1), tint(pick(r, TIMBER)), x, (high + FLOOR) / 2, 0.03)
    m.rotation.z = (r() - 0.5) * 0.012
    on.add(m)
  }
  for (const s of [-1, 1]) upright(s * (long / 2 - 0.05))
  const spaces = Math.round(long / POST.apart)
  for (let i = 1; i < spaces; i++) {
    const x = -long / 2 + (long * i) / spaces, near = [0, 0.15, -0.15, 0.3, -0.3, 0.45, -0.45].map((d) => x + d).find((v) => free(v, POST.clear))
    if (near !== undefined) upright(near)
  }
  const plate = mesh(box(long, PLATE.tall, PLATE.deep, 0.04, 1), tint(TIMBER[1]), 0, top - PLATE.tall / 2, 0.04)
  plate.rotation.z = (r() - 0.5) * 0.008
  on.add(plate)
  skirting(on, long, openings.filter((o) => o.kind === 'door'), tint)
  if (!isLong(side)) gable(house, on, tint)
}

function skirting(on: THREE.Group, long: number, doors: Opening[], tint: RoomPaints['tint']) {
  let from = -long / 2
  const board = (to: number) => { if (to - from > 0.1) on.add(mesh(box(to - from, SKIRT.tall, SKIRT.deep, 0.015, 1), tint(TIMBER[2]), (from + to) / 2, FLOOR + SKIRT.tall / 2, 0.015)) }
  for (const o of [...doors].sort((a, b) => b.at - a.at)) {
    board(-o.at - o.wide / 2 - 0.08)
    from = -o.at + o.wide / 2 + 0.08
  }
  board(long / 2)
}

function gable({ size: { depth }, roof }: House, on: THREE.Group, tint: RoomPaints['tint']) {
  const foot = roof.heightAt(depth / 2 - WALL), half = depth / 2 - WALL, rise = roof.ridge - foot, long = Math.hypot(half, rise)
  on.add(mesh(box(0.16, rise - 0.12, 0.12, 0.035, 1), tint(TIMBER[0]), 0, foot + rise / 2 - 0.08, 0.03))
  for (const s of [-1, 1]) {
    const beam = mesh(box(long, 0.16, 0.14, 0.04, 1), tint(TIMBER[1]), (s * half) / 2 - s * 0.05, foot + rise / 2 - 0.1, 0.04)
    beam.rotation.z = -s * Math.atan2(rise, half)
    const brace = mesh(box(0.13, rise * 0.62, 0.1, 0.03, 1), tint(TIMBER[2]), s * half * 0.3, foot + rise * 0.24, 0.03)
    brace.rotation.z = -s * 0.75
    on.add(beam, brace)
  }
}

function windowInside(on: THREE.Group, o: Opening, { tint, pane, lead }: RoomPaints) {
  const x = -o.at, y = GLASS.y, back = 0.07 - WALL, frame = { wide: 1.12, tall: 1.06, deep: 0.09, soft: 0.02 }
  on.add(mesh(windowFrame(frame), tint(TIMBER[0]), x, y, 0.02), sheer(mesh(new THREE.PlaneGeometry(GLASS.wide, GLASS.tall), pane, x, y, back)), sheer(mesh(new THREE.PlaneGeometry(GLASS.wide, GLASS.tall), lead, x, y, back + 0.012)))
  on.add(sheer(mesh(box(0.05, GLASS.tall, 0.05, 0.015, 1), tint(TIMBER[2]), x, y, back + 0.03)), sheer(mesh(box(GLASS.wide, 0.05, 0.05, 0.015, 1), tint(TIMBER[2]), x, y + 0.08, back + 0.03)))
  on.add(mesh(box(SILL.wide, SILL.tall, SILL.deep, 0.025, 2), tint(OAK[2]), x, o.from - 0.05, 0.02), mesh(box(SILL.wide, 0.12, 0.12, 0.035, 1), tint(TIMBER[1]), x, o.to + 0.09, 0.05))
}

export function slopeFace({ house, recipe: { tear }, paints: { bits, tint } }: Build, s: 1 | -1): Face {
  const { roof, size: { width, depth } } = house, name = s > 0 ? 'front slope' : 'back slope', r = house.random(name), group = new THREE.Group()
  const long = (depth / 2 - WALL) / Math.cos(roof.slope), wide = width - 2 * WALL, torn = s > 0 && house.part('roof')!.state === 'torn' ? tear : undefined
  const boards = new Bits(new THREE.BoxGeometry(), bits)
  for (const { y, h, u, w } of courses(r, wide, 0, long, [...CEILING.tall], [...CEILING.long])) {
    const from = u - w / 2 - wide / 2, to = Math.min(wide / 2, from + w), tall = Math.min(h, long - y), down = y + tall / 2
    for (const [a, b] of torn ? tearSpan(torn, from, to, down, r) : [[from, to]]) {
      const at = roof.at(down, CEILING.lift)
      boards.add([(a + b) / 2, at.y, s * at.out], [s * roof.slope, 0, 0], [b - a - CEILING.gap, CEILING.thick, tall - CEILING.gap], pick(r, PINE), 0.9 + r() * 0.18)
    }
  }
  const timber = (size: [number, number, number], x: number, down: number, lift: number, color: string) => {
    const at = roof.at(down, lift), m = mesh(box(...size, 0.03, 1), tint(color), x, at.y, s * at.out)
    m.rotation.x = s * roof.slope
    group.add(m)
  }
  if (!torn) {
    const at = roof.at(long / 2, CEILING.lift + CEILING.thick), back = mesh(new THREE.BoxGeometry(wide, 0.02, long), tint(PINE[1]), 0, at.y, s * at.out)
    back.rotation.x = s * roof.slope
    group.add(back)
  }
  for (const x of rafters(wide, torn)) timber([RAFTER.wide, RAFTER.deep, long], x, long / 2, RAFTER.lift, pick(r, TIMBER))
  timber([wide, PURLIN.thick, PURLIN.thick], 0, long * PURLIN.down, PURLIN.lift, TIMBER[1])
  group.add(boards.build(false), mesh(box(wide, 0.2, 0.16, 0.04, 1), tint(TIMBER[0]), 0, roof.ridge - 0.26, 0))
  const at = roof.at(0, 0)
  return { name, group, from: new THREE.Vector3(0, at.y, 0), into: new THREE.Vector3(0, -Math.cos(roof.slope), -s * Math.sin(roof.slope)) }
}
function rafters(wide: number, torn?: Tear) {
  const count = Math.round(wide / RAFTER.apart), all = Array.from({ length: count }, (_, i) => -wide / 2 + (wide * (i + 0.5)) / count)
  if (!torn) return all
  const beside = torn.wide + 0.1
  return [...all.filter((x) => Math.abs(x - torn.at) > beside), ...torn.rafters]
}

export function floor({ house, paints: { bits, tint } }: Build) {
  const inside = insideOf(house), group = new THREE.Group(), r = house.random('floor'), wide = inside.x1 - inside.x0, deep = inside.z1 - inside.z0
  const planks = new Bits(box(1, 1, 1, 0.02, 1), bits), stones = new Bits(box(1, 1, 1, 0.13, 1), bits)
  for (const { y, h, u, w } of courses(r, wide, 0, deep, [...PLANK.tall], [...PLANK.long])) {
    const from = u - w / 2, to = Math.min(wide, from + w), tall = Math.min(h, deep - y)
    planks.add([inside.x0 + (from + to) / 2, FLOOR - PLANK.thick / 2, inside.z0 + y + tall / 2], [0, 0, (r() - 0.5) * 0.002], [to - from - PLANK.gap, PLANK.thick, tall - PLANK.gap], pick(r, OAK), 0.88 + r() * 0.2)
  }
  group.add(mesh(new THREE.BoxGeometry(wide + 0.02, 0.05, deep + 0.02), tint('#4a382c'), 0, FLOOR - PLANK.thick - 0.03, 0))
  for (const side of SIDES) foundation(house.part(`${side} wall`)!, stones, r)
  for (const d of house.parts) if (d.kind === 'door') {
    const p = place(d, 0, -WALL / 2 + 0.03), sill = mesh(box(1.14, 0.1, WALL + 0.12, 0.02, 1), tint(OAK[1]), p.x, FLOOR - 0.045, p.z)
    sill.rotation.y = d.turn
    group.add(sill)
  }
  group.add(planks.build(false), stones.build(false))
  return group
}
function foundation(wall: Part, stones: Bits, r: () => number) {
  const long = wall.width + (isLong(wall.side!) ? 0.1 : -2 * WALL)
  for (const { u, w } of courses(r, long, 0, 0.1, [0.2, 0], [...FOUNDATION.wide])) {
    const from = u - w / 2, to = Math.min(long, from + w), p = place(wall, (from + to) / 2 - long / 2, -WALL / 2 + 0.03)
    if (to - from < 0.08) continue
    stones.add([p.x, FOUNDATION.top - FOUNDATION.tall / 2, p.z], [0, wall.turn + (r() - 0.5) * 0.04, 0], [(to - from) * 0.97, FOUNDATION.tall * (0.94 + r() * 0.08), FOUNDATION.deep], pick(r, STONE), 0.85 + r() * 0.2)
  }
}
