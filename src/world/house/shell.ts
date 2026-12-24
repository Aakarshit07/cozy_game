import * as THREE from 'three'
import { SIDES, isLong, type House, type Side } from '../../../engine/kit/index.ts'
import { WALL, openingsOf, slabLength, type Opening } from './measure.ts'

export type Slab = { from: number; to: number; tighter?: number }
const WHOLE: Slab = { from: 0, to: WALL }
const CURVE = 9

function outline(house: House, side: Side, tighter: number) {
  const { size: { depth, height }, roof } = house, half = slabLength(house, side) / 2, s = new THREE.Shape()
  s.moveTo(-half, 0)
  for (const o of openingsOf(house, side)) if (o.kind === 'door') doorway(s, o, tighter)
  s.lineTo(half, 0)
  const eaves = isLong(side) ? height : roof.heightAt(depth / 2 - WALL)
  s.lineTo(half, eaves)
  if (!isLong(side)) s.lineTo(0, roof.ridge)
  s.lineTo(-half, eaves)
  return s
}
function doorway(s: THREE.Shape, o: Opening, tighter: number) {
  const r = o.wide / 2 - tighter, spring = o.to - o.wide / 2
  s.lineTo(o.at - r, 0)
  s.lineTo(o.at - r, spring)
  s.absarc(o.at, spring, r, Math.PI, 0, true)
  s.lineTo(o.at + r, 0)
}
function pane(o: Opening, tighter: number) {
  const r = o.wide / 2 - tighter, hole = new THREE.Path(), from = o.from + tighter, to = o.to - tighter
  hole.moveTo(o.at - r, from)
  hole.lineTo(o.at + r, from)
  hole.lineTo(o.at + r, to)
  hole.lineTo(o.at - r, to)
  hole.closePath()
  return hole
}

export function wallSlab(house: House, side: Side, { from, to, tighter = 0 }: Slab = WHOLE) {
  const wall = house.part(`${side} wall`)!, shape = outline(house, side, tighter)
  shape.holes.push(...openingsOf(house, side).filter((o) => o.kind === 'window').map((o) => pane(o, tighter)))
  return new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: CURVE })
    .translate(0, 0, -to).rotateY(wall.turn).translate(wall.x, 0, wall.z)
}

export function wallPlate({ size: { width, depth, height }, roof }: House, side: Side, { from, to }: Slab = WHOLE) {
  const half = depth / 2, s = side === 'back' ? -1 : 1, out = half - from, back = half - to
  const shape = new THREE.Shape([new THREE.Vector2(-out, height), new THREE.Vector2(-back, height), new THREE.Vector2(-back, roof.heightAt(back)), new THREE.Vector2(-out, roof.heightAt(out))])
  return new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false }).translate(0, 0, -width / 2).rotateY((s * Math.PI) / 2)
}

export const shellPieces = (house: House) => [
  ...SIDES.map((side) => ({ side, geometry: wallSlab(house, side) })),
  ...SIDES.filter(isLong).map((side) => ({ side: `${side} plate`, geometry: wallPlate(house, side) })),
]
