import * as THREE from 'three'
import { layers, shingles, type Part, type Random, type Shingle } from '../../../engine/kit/index.ts'
import { box, mesh, pick } from '../bits.ts'
import type { Tear } from './recipe.ts'
import type { Site } from './site.ts'

const TILE = { wide: 0.2586, tall: 0.2513, stagger: 0.22, lift: 0.13, lean: 0.1 }
const CAP = 0.395
const SAG = 0.11
const RAGGED = 0.181
const SLIPPED = 0.16

export const sag = (width: number, x: number) => -SAG * Math.cos((x / (width + 1)) * Math.PI)
const inTear = (t: Tear, x: number, down: number, row: number) => ((x - t.at) / (t.wide + Math.sin(row * 2.1) * RAGGED)) ** 2 + ((down - t.down) / t.tall) ** 2 < 1

export function roof(site: Site, part: Part) {
  const { house, recipe: { tear } } = site, r = house.random(part.name), torn = part.state === 'torn'
  if (torn && !tear) throw new Error('house: the roof is torn, but the recipe does not say where')
  tiles(site, 1, r, tear, torn)
  tiles(site, -1, r)
  ridge(site, r)
  if (torn) rafters(site, tear!)
  else if (tear) mend(site, tear)
  for (const side of [1, -1]) boards(site, side)
}

const slates = ({ house: { roof } }: Site) => shingles(roof.width, roof.length, TILE.wide, TILE.tall, TILE.stagger)

function tiles(site: Site, side: number, r: Random, tear?: Tear, torn = false) {
  for (const t of slates(site)) {
    if (tear && inTear(tear, t.home, t.down, t.row)) continue
    tile(site, side, t, r, torn && inTear(tear!, t.home + t.w, t.down, t.row) ? SLIPPED : 0)
  }
}
function mend(site: Site, tear: Tear) {
  const r = site.house.random('mended tiles')
  for (const t of slates(site)) if (inTear(tear, t.home, t.down, t.row)) tile(site, 1, t, r, 0)
}
function tile({ house: { roof, size }, recipe: { colours }, heaps }: Site, side: number, t: Shingle, r: Random, slip: number) {
  const { y, out } = roof.at(t.down, TILE.lift + (r() - 0.5) * 0.02)
  const damp = Math.sin(t.x * 1.3 + side) + Math.sin(t.row * 0.55 + t.x * 0.6) + r() * 1.1, mossy = damp > 1.15 && r() < 0.8
  heaps.tiles.add([t.x, y + sag(size.width, t.x), side * out], [side * (roof.slope - TILE.lean), 0, (r() - 0.5) * 0.07 + slip], [t.w * (0.86 + r() * 0.14), 0.05 + r() * 0.03, t.h * (1.35 + r() * 0.4)], pick(r, mossy ? colours.moss : colours.tiles), 0.86 + r() * 0.26)
}

function ridge({ house: { roof, size }, recipe: { colours }, heaps }: Site, r: Random) {
  const count = Math.round(roof.width / CAP)
  for (let i = 0; i < count; i++) {
    const x = -roof.width / 2 + (roof.width / count) * (i + 0.5)
    heaps.tiles.add([x, roof.ridge + 0.18 + sag(size.width, x), 0], [0, 0, (r() - 0.5) * 0.08], [0.43, 0.17, 0.36], pick(r, colours.tiles), 0.95 + r() * 0.12)
  }
}

function rafters({ house: { roof, size }, group, paints }: Site, tear: Tear) {
  for (const x of tear.rafters) {
    const rafter = mesh(box(0.11, 0.11, 2.6, 0.03, 1), paints.beam, x, size.height + size.rise / 2 + 0.14, size.depth / 4 + 0.12)
    rafter.rotation.x = roof.slope
    group.add(rafter)
  }
}

function boards({ house: { roof, size: { width, depth, height, rise, eaves } }, group, paints }: Site, side: number) {
  const middle = height + rise / 2 - 0.02
  const under = mesh(box(roof.width - 0.4, 0.05, roof.length - 0.25), paints.boards, 0, middle, side * (depth / 4 + 0.04))
  const edges = [-1, 1].map((s) => mesh(box(0.1, 0.24, roof.length + 0.1, 0.04, 1), paints.wood, s * (width / 2 + eaves - 0.03), middle + sag(width, width / 2), side * (depth / 4 + 0.08)))
  for (const board of [under, ...edges]) {
    board.rotation.x = side * roof.slope
    group.add(board)
  }
}

export function chimney({ house, recipe, heaps, group, paints }: Site, part: Part) {
  const r = house.random(part.name), { x, z, top } = part
  for (const { y, h } of layers(r, part.y, top, [0.2, 0.05])) {
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) heaps.stones.add([x + ox * 0.22 + (r() - 0.5) * 0.05, y + h / 2, z + oz * 0.22 + (r() - 0.5) * 0.05], [0, (r() - 0.5) * 0.15, 0], [0.43, h * 0.97, 0.43], pick(r, recipe.colours.stones), 0.9 + r() * 0.2)
  }
  group.add(mesh(box(1.12, 0.14, 1.12, 0.05), paints.wood, x, top + 0.06, z))
  for (const s of [-1, 1]) group.add(mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.42, 14), paints.clay, x + s * 0.24, top + 0.3 - (s > 0 ? 0.05 : 0), z))
}
export const smokeFrom = (chimney: Part) => new THREE.Vector3(chimney.x + 0.24, chimney.top + 0.65, chimney.z)
