import * as THREE from 'three'
import { layers, shingles, type Part, type Random, type Shingle } from '../../../engine/kit/index.ts'
import { box, mesh, pick } from '../bits.ts'
import type { Tear } from './recipe.ts'
import { hasQuirk, type Site } from './site.ts'

const TILE = { wide: 0.2586, tall: 0.2513, stagger: 0.22, lift: 0.13, lean: 0.1, slip: 0.16 }
const CAP = { apart: 0.395, size: [0.43, 0.17, 0.36], up: 0.18 } as const
const SAG = 0.11
const RAGGED = 0.181
const RAGGED_POINTS = 30, SPLINTER = 0.22
const RAFTER = { thick: 0.11, lift: 0.06, under: 0.1 }
const BOARD = { thick: 0.05, narrower: 0.4, from: -0.03, short: 0.12, lift: 0.017, down: 0.02 }
const EDGE = { wide: 0.1, tall: 0.24, longer: 0.1, inside: 0.03, out: 0.08, down: 0.07 }
const FLUE = { stone: 0.43, middle: 0.22, tall: [0.2, 0.05], shift: 0.1 } as const
const TOP = { wide: 1.12, tall: 0.14, up: 0.06 }
const POT = { apart: 0.24, up: 0.3, tall: 0.42, top: 0.14, foot: 0.18, lower: 0.05, smoke: 0.65 }

export const sag = (width: number, x: number) => -SAG * Math.cos((x / (width + 1)) * Math.PI)
const inTear = (t: Tear, x: number, down: number, row: number) =>
  ((x - t.at) / (t.wide + Math.sin(row * 2.1) * RAGGED)) ** 2 + ((down - t.down) / t.tall) ** 2 < 1
export const overTear = (t: Tear, x: number, down: number) => inTear(t, x, down, Math.floor(down / TILE.tall))

export function cover(site: Site, part: Part) {
  const { house, recipe: { tear } } = site, r = house.random(part.name), torn = part.state === 'torn'
  tiles(site, 1, r, tear, torn)
  tiles(site, -1, r)
  ridge(site, r)
  underTiles(site, 1, torn ? tear : undefined)
  underTiles(site, -1)
  if (tear && torn) for (const x of tear.rafters) rafter(site, tear, x)
  else if (tear) mend(site, tear)
}

const slates = ({ house: { roof } }: Site) => shingles(roof.width, roof.length, TILE.wide, TILE.tall, TILE.stagger)

function tiles(site: Site, side: number, r: Random, tear?: Tear, torn = false) {
  for (const t of slates(site)) {
    if (tear && inTear(tear, t.home, t.down, t.row)) continue
    tile(site, side, t, r, torn && inTear(tear!, t.home + t.w, t.down, t.row) ? TILE.slip : 0)
  }
}
function mend(site: Site, tear: Tear) {
  const r = site.house.random('mended tiles')
  for (const t of slates(site)) if (inTear(tear, t.home, t.down, t.row)) tile(site, 1, t, r, 0)
}
function tile({ house: { roof, size }, recipe: { colours }, heaps }: Site, side: number, t: Shingle, r: Random, slip: number) {
  const { y, out } = roof.at(t.down, TILE.lift + (r() - 0.5) * 0.02)
  const damp = Math.sin(t.x * 1.3 + side) + Math.sin(t.row * 0.55 + t.x * 0.6) + r() * 1.1, mossy = damp > 1.15 && r() < 0.8
  const turn: [number, number, number] = [side * (roof.slope - TILE.lean), 0, (r() - 0.5) * 0.07 + slip]
  const form: [number, number, number] = [t.w * (0.86 + r() * 0.14), 0.05 + r() * 0.03, t.h * (1.35 + r() * 0.4)]
  heaps.tiles.add([t.x, y + sag(size.width, t.x), side * out], turn, form, pick(r, mossy ? colours.moss : colours.tiles), 0.86 + r() * 0.26)
}

function ridge({ house: { roof, size }, recipe: { colours }, heaps }: Site, r: Random) {
  const count = Math.round(roof.width / CAP.apart)
  for (let i = 0; i < count; i++) {
    const x = -roof.width / 2 + (roof.width / count) * (i + 0.5), y = roof.ridge + CAP.up + sag(size.width, x)
    heaps.tiles.add([x, y, 0], [0, 0, (r() - 0.5) * 0.08], [...CAP.size], pick(r, colours.tiles), 0.95 + r() * 0.12)
  }
}

function rafter({ house: { roof }, group, paints }: Site, tear: Tear, x: number) {
  const reach = tear.tall * Math.sqrt(1 - ((x - tear.at) / tear.wide) ** 2) + RAFTER.under, spot = roof.at(tear.down, RAFTER.lift)
  const beam = mesh(box(RAFTER.thick, RAFTER.thick, reach * 2, 0.03, 1), paints.beam, x, spot.y, spot.out)
  beam.rotation.x = roof.slope
  group.add(beam)
}

function underTiles({ house, group, paints }: Site, s: number, tear?: Tear) {
  const { roof } = house, long = roof.length - BOARD.short - BOARD.from, half = BOARD.from + long / 2, wide = roof.width - BOARD.narrower
  const middle = roof.at(half, BOARD.lift), board = mesh(tear ? tornBoard(house, tear, wide, long, half) : box(wide, BOARD.thick, long), paints.boards, 0, middle.y, s * middle.out)
  board.rotation.x = s * roof.slope
  group.add(board)
}
export function tearSpan(tear: Tear, from: number, to: number, down: number, r: Random): [number, number][] {
  const reach = 1 - ((down - tear.down) / tear.tall) ** 2
  if (reach <= 0) return [[from, to]]
  const half = tear.wide * Math.sqrt(reach), left = tear.at - half + (r() - 0.3) * SPLINTER, right = tear.at + half - (r() - 0.3) * SPLINTER
  return ([[from, Math.min(to, left)], [Math.max(from, right), to]] as [number, number][]).filter(([a, b]) => b - a > 0.05)
}
function tearEdge(r: Random, tear: Tear, grow = 0) {
  return Array.from({ length: RAGGED_POINTS }, (_, i) => {
    const a = (i / RAGGED_POINTS) * Math.PI * 2, far = 1 + grow - (i % 2 ? r() * 0.09 : 0)
    return new THREE.Vector2(tear.at + Math.cos(a) * tear.wide * far, tear.down + Math.sin(a) * tear.tall * far)
  })
}
function tornBoard(house: Site['house'], tear: Tear, wide: number, long: number, half: number) {
  const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2((x * wide) / 2, (y * long) / 2)))
  s.holes.push(new THREE.Path(tearEdge(house.random('torn boards'), tear).map((p) => p.setY(p.y - half))))
  return new THREE.ExtrudeGeometry(s, { depth: BOARD.thick, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, BOARD.thick / 2, 0)
}

export function edges({ house: { roof, size: { width, depth, height, rise, eaves } }, group, paints }: Site) {
  const y = height + rise / 2 - BOARD.down, side = width / 2 + eaves - EDGE.inside, edge = box(EDGE.wide, EDGE.tall, roof.length + EDGE.longer, 0.04, 1)
  for (const s of [1, -1]) for (const x of [-side, side]) {
    const board = mesh(edge, paints.wood, x, y - EDGE.down + sag(width, width / 2), s * (depth / 4 + EDGE.out))
    board.rotation.x = s * roof.slope
    group.add(board)
  }
}

export function chimney(site: Site, part: Part) {
  const { house, recipe, group, paints } = site, r = house.random(part.name), { x, z, top } = part
  for (const { y, h, row } of layers(r, part.y, top, [...FLUE.tall])) {
    flueStones(site, part, r, y, h, hasQuirk(recipe, 'straight chimney') ? 0 : row % 2 ? FLUE.shift : -FLUE.shift)
  }
  group.add(mesh(box(TOP.wide, TOP.tall, TOP.wide, 0.05), paints.wood, x, top + TOP.up, z))
  for (const s of [-1, 1]) {
    const pot = new THREE.CylinderGeometry(POT.top, POT.foot, POT.tall, 14)
    group.add(mesh(pot, paints.clay, x + s * POT.apart, top + POT.up - (s > 0 ? POT.lower : 0), z))
  }
}
function flueStones({ recipe, heaps }: Site, { x, z }: Part, r: Random, y: number, h: number, seam: number) {
  const spot = (o: number) => o * FLUE.middle + seam / 2 + (r() - 0.5) * 0.05, wide = (o: number) => FLUE.stone - o * seam
  for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const at: [number, number, number] = [x + spot(ox), y + h / 2, z + spot(oz)], turn: [number, number, number] = [0, (r() - 0.5) * 0.15, 0]
    heaps.stones.add(at, turn, [wide(ox), h * 0.97, wide(oz)], pick(r, recipe.colours.stones), 0.9 + r() * 0.2)
  }
}
export const smokeFrom = (chimney: Part) => new THREE.Vector3(chimney.x + POT.apart, chimney.top + POT.smoke, chimney.z)
