import * as THREE from 'three'
import { courses, layers, place, type Part } from '../../../engine/kit/index.ts'
import { box, mesh, pick } from '../bits.ts'
import { tuckOf } from './recipe.ts'
import type { Site } from './site.ts'

const BASE = { front: 0.72, side: 0.8 }
const RAGGED = 0.3
const BEAM_LEAN = 0.006, POST_LEAN = 0.02
const BRACE = { out: 0.3696, up: 0.2769, wide: 0.2222, tall: 0.224 }
const BRICKS = { count: 9, width: 0.75, rows: 3, rowHeight: 0.13 }

export function shell({ house: { size: { width, depth, height, rise } }, group, paints }: Site) {
  const half = depth / 2, outline = new THREE.Shape([[-half, 0], [half, 0], [half, height], [0, height + rise], [-half, height]].map(([z, y]) => new THREE.Vector2(z, y)))
  group.add(mesh(new THREE.ExtrudeGeometry(outline, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY(Math.PI / 2), paints.plaster))
}

export function wall(site: Site, part: Part) {
  baseStones(site, part)
  if (part.side === 'front' || part.side === 'back') wallBeam(site, part)
  else gable(site, part)
}

function baseStones({ house, recipe, heaps }: Site, part: Part) {
  const r = house.random(part.name), top = part.side === 'front' ? BASE.front : BASE.side
  for (const { y, h, u, w } of courses(r, part.width, 0, top, [0.2, 0.08], [0.26, 0.3], -0.05)) {
    const p = place(part, u - part.width / 2)
    if (house.inHole(part.side!, { ...p, y }) || (y > top - RAGGED && r() < 0.5)) continue
    heaps.stones.add([p.x, y + h / 2, p.z], [(r() - 0.5) * 0.08, part.turn, (r() - 0.5) * 0.07], [w * 0.97, h * 0.96, 0.24 + r() * 0.08], pick(r, recipe.colours.stones), 0.9 + r() * 0.2)
  }
}

function wallBeam({ recipe, group, paints }: Site, part: Part) {
  const beam = mesh(box(part.width + 0.5, 0.2, 0.24, 0.04, 1), paints.beam, part.x, part.top - 0.02 - tuckOf(recipe), part.z)
  beam.rotation.z = BEAM_LEAN
  group.add(beam)
}

function gable({ house: { size: { depth, height, rise } }, recipe, group, paints }: Site, part: Part) {
  const half = depth / 2, tuck = tuckOf(recipe), tall = rise * BRACE.tall, wide = half * BRACE.wide
  group.add(mesh(box(0.2, 0.2, depth + 0.4 - tuck, 0.04, 1), paints.beam, part.x, height - tuck, 0), mesh(box(0.18, rise - 0.25, 0.2, 0.04, 1), paints.beam, part.x, height + rise / 2 - 0.1, 0))
  for (const s of [-1, 1]) {
    const lean = Math.atan2(wide, tall), brace = mesh(box(0.15, Math.hypot(tall, wide) * 2 - tuck, 0.15, 0.04, 1), paints.beam, part.x, height + rise * BRACE.up - (Math.cos(lean) * tuck) / 2, s * (half * BRACE.out - (Math.sin(lean) * tuck) / 2))
    brace.rotation.x = s * lean
    group.add(brace)
  }
}

export function corner({ house, recipe, heaps }: Site, part: Part) {
  const r = house.random(part.name), sx = Math.sign(part.x), sz = Math.sign(part.z), tuck = tuckOf(recipe), top = part.top - 0.1 - tuck
  for (const { y, h: tall, row } of layers(r, 0.1, top, [0.25, 0.06])) {
    const long = row % 2, h = Math.min(tall, top + 0.31 - tuck - y)
    heaps.stones.add([part.x - sx * (long ? 0.12 : 0), y + h / 2, part.z - sz * (long ? 0 : 0.12)], [0, (r() - 0.5) * 0.08, 0], [long ? 0.6 : 0.36, h * 0.96, long ? 0.36 : 0.6], pick(r, recipe.colours.stones), 0.92 + r() * 0.18)
  }
}

export function post({ house: { size: { height } }, recipe, group, paints }: Site, part: Part) {
  const tuck = tuckOf(recipe), beam = mesh(box(0.17, height - 0.72 - tuck, 0.2, 0.04, 1), paints.beam, part.x, (height - tuck) / 2 + 0.34, part.z)
  beam.rotation.set(0, part.turn, POST_LEAN * Math.cos(part.turn))
  group.add(beam)
}

export function bareBricks({ house, recipe, heaps }: Site) {
  for (const [name, patch] of Object.entries(recipe.bricks)) {
    const r = house.random(name), face = house.part(`${patch.on} wall`)!, along = patch.on === 'back' || patch.on === 'right' ? -1 : 1
    for (let i = 0; i < BRICKS.count; i++) {
      const p = place(face, along * patch.at + (r() - 0.5) * BRICKS.width, 0.015), y = patch.y + ((r() * BRICKS.rows) | 0) * BRICKS.rowHeight
      heaps.stones.add([p.x, y, p.z], [0, face.turn, (r() - 0.5) * 0.1], [0.27, 0.11, 0.07], pick(r, recipe.colours.stones.slice(0, 3)))
    }
  }
}

