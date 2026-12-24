import * as THREE from 'three'
import { courses, isLong, layers, place, type Part } from '../../../engine/kit/index.ts'
import { box, mesh, pick } from '../bits.ts'
import { hasQuirk, tuckOf, type Site } from './site.ts'

const BASE = { front: 0.72, side: 0.8, ragged: 0.3, start: -0.15, inset: 0.1 }
const BASE_STONE = { tall: [0.2, 0.08], wide: [0.26, 0.3], deep: 0.24, more: 0.08 } as const
const CORNER = { from: 0.1, below: 0.1, over: 0.31, tall: [0.25, 0.06], long: 0.6, short: 0.36, shift: 0.12 } as const
const WALL_BEAM = { past: 0.5, tall: 0.2, deep: 0.24, down: 0.02, lean: 0.006 }
const GABLE_BEAM = { past: 0.4, thick: 0.2 }
const KING_POST = { wide: 0.18, deep: 0.2, foot: 0.025, below: 0.225 }
const BRACE = { thick: 0.15, foot: 0.1474, lift: 0.1375, sink: 1.2, head: 0.5456 }
const POST = { wide: 0.17, deep: 0.2, foot: 0.7, lean: 0.02 }
const BRICKS = { count: 9, width: 0.75, rows: 3, rowHeight: 0.13, size: [0.27, 0.11, 0.07], out: 0.015 } as const

export function shell({ house: { size: { width, depth, height, rise } }, group, paints }: Site) {
  const half = depth / 2, outline = [[-half, 0], [half, 0], [half, height], [0, height + rise], [-half, height]]
  const body = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y))), { depth: width, bevelEnabled: false })
  group.add(mesh(body.translate(0, 0, -width / 2).rotateY(Math.PI / 2), paints.plaster))
}

export function wall(site: Site, part: Part) {
  baseStones(site, part)
  if (isLong(part.side!)) wallBeam(site, part)
  else gable(site, part)
}

function baseStones({ house, recipe, heaps }: Site, part: Part) {
  const { colours } = recipe, ragged = hasQuirk(recipe, 'weathered')
  const r = house.random(part.name), top = part.side === 'front' ? BASE.front : BASE.side
  for (const { y, h, u, w } of courses(r, part.width - 2 * BASE.inset, 0, top, [...BASE_STONE.tall], [...BASE_STONE.wide], BASE.start)) {
    const p = place(part, u + BASE.inset - part.width / 2)
    if (house.inHole(part.side!, { ...p, y }) || (ragged && y > top - BASE.ragged && r() < 0.5)) continue
    const turn: [number, number, number] = [(r() - 0.5) * 0.08, part.turn, (r() - 0.5) * 0.07]
    const size: [number, number, number] = [w * 0.97, h * 0.96, BASE_STONE.deep + r() * BASE_STONE.more]
    heaps.stones.add([p.x, y + h / 2, p.z], turn, size, pick(r, colours.stones), 0.9 + r() * 0.2)
  }
}

function wallBeam({ recipe, group, paints }: Site, part: Part) {
  const y = part.top - WALL_BEAM.down - tuckOf(recipe)
  const beam = mesh(box(part.width + WALL_BEAM.past, WALL_BEAM.tall, WALL_BEAM.deep, 0.04, 1), paints.beam, part.x, y, part.z)
  beam.rotation.z = WALL_BEAM.lean
  group.add(beam)
}

function gable(site: Site, part: Part) {
  const { house: { size: { depth, height }, roof }, recipe, group, paints } = site, tuck = tuckOf(recipe)
  const beam = box(GABLE_BEAM.thick, GABLE_BEAM.thick, depth + GABLE_BEAM.past - tuck, 0.04, 1)
  const foot = height - tuck + KING_POST.foot, top = roof.ridge - KING_POST.below
  const post = box(KING_POST.wide, top - foot, KING_POST.deep, 0.04, 1)
  group.add(mesh(beam, paints.beam, part.x, height - tuck, 0), mesh(post, paints.beam, part.x, (top + foot) / 2, 0))
  for (const s of [-1, 1]) brace(site, part.x, s)
}

function brace({ house: { size: { depth, height, rise } }, recipe, group, paints }: Site, x: number, s: number) {
  const half = depth / 2, tuck = tuckOf(recipe)
  const foot = { z: half * BRACE.foot, y: height + BRACE.lift - tuck * BRACE.sink }
  const head = { z: half * (BRACE.head), y: height + rise * (1 - BRACE.head) }
  const long = Math.hypot(head.z - foot.z, head.y - foot.y)
  const beam = mesh(box(BRACE.thick, long, BRACE.thick, 0.04, 1), paints.beam, x, (foot.y + head.y) / 2, (s * (foot.z + head.z)) / 2)
  beam.rotation.x = s * Math.atan2(head.z - foot.z, head.y - foot.y)
  group.add(beam)
}

export function corner({ house, recipe, heaps }: Site, part: Part) {
  const r = house.random(part.name), sx = Math.sign(part.x), sz = Math.sign(part.z), tuck = tuckOf(recipe), top = part.top - CORNER.below - tuck
  for (const { y, h: tall, row } of layers(r, CORNER.from, top, [...CORNER.tall])) {
    const across = row % 2, h = Math.min(tall, top + CORNER.over - tuck - y)
    const x = part.x - sx * (across ? CORNER.shift : 0), z = part.z - sz * (across ? 0 : CORNER.shift)
    const size: [number, number, number] = [across ? CORNER.long : CORNER.short, h * 0.96, across ? CORNER.short : CORNER.long]
    heaps.stones.add([x, y + h / 2, z], [0, (r() - 0.5) * 0.08, 0], size, pick(r, recipe.colours.stones), 0.92 + r() * 0.18)
  }
}

export function post({ recipe, group, paints }: Site, part: Part) {
  const top = recipe.size.height - WALL_BEAM.down - tuckOf(recipe)
  const beam = mesh(box(POST.wide, top - POST.foot, POST.deep, 0.04, 1), paints.beam, part.x, (top + POST.foot) / 2, part.z)
  beam.rotation.set(0, part.turn, POST.lean * Math.cos(part.turn))
  group.add(beam)
}

export function bareBricks({ house, recipe: { bricks = {}, colours }, heaps }: Site) {
  for (const [name, patch] of Object.entries(bricks)) {
    const r = house.random(name), face = house.part(`${patch.on} wall`)!, along = patch.on === 'back' || patch.on === 'right' ? -1 : 1
    for (let i = 0; i < BRICKS.count; i++) {
      const p = place(face, along * patch.at + (r() - 0.5) * BRICKS.width, BRICKS.out), y = patch.y + ((r() * BRICKS.rows) | 0) * BRICKS.rowHeight
      heaps.stones.add([p.x, y, p.z], [0, face.turn, (r() - 0.5) * 0.1], [...BRICKS.size], pick(r, colours.stones.slice(0, 3)))
    }
  }
}
