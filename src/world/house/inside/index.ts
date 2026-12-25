import * as THREE from 'three'
import { mergeStill } from '../../../../engine/perf/merge.three.ts'
import { SIDES, isLong, type House } from '../../../../engine/kit/index.ts'
import { glow } from '../../buildings'
import { makeFire } from '../../fire'
import { FLOOR } from '../measure'
import { doorLeaf } from '../openings'
import type { Site } from '../site'
import { DRAWN, type Piece } from './furniture'
import { makeRoomPaints, type RoomPaints } from './paints'
import { boxOf, insideOf, rightward, roomProblems, sizeOf, type Placed, type Room } from './room'
import { againstWall, floor, innerTop, leafBack, slopeFace, wallFace, type Build, type Face } from './surfaces'

export const ROOM_FIRE = {
  base: 0.17,
  tongues: [
    { reach: 0, wide: 0.42, tall: 0.62 }, { reach: 0.09, wide: 0.34, tall: 0.5 }, { reach: 0.13, wide: 0.3, tall: 0.44 },
    { reach: 0.15, wide: 0.27, tall: 0.36 }, { reach: 0.17, wide: 0.22, tall: 0.28 }, { reach: 0.19, wide: 0.2, tall: 0.22 },
  ],
  logs: { thick: 0.055, long: 0.52, laid: [{ turn: 1.35, lean: 1.52, y: 0.13, out: 0.06 }, { turn: 1.75, lean: 1.5, y: 0.13, out: -0.07 }, { turn: 1.55, lean: 1.42, y: 0.23, out: 0 }] },
  coals: { count: 60, spread: 0.24, y: 0.045 },
}
const SHOWN = 0.04, TALL = 1.5
type Alike = (m: THREE.Material) => string | null

function flueOf(house: House, p: Placed) {
  if (!('on' in p)) return null
  const spot = againstWall(house, p.on), at = new THREE.Vector3(), chimneys = house.parts.filter((c) => c.kind === 'chimney')
  spot.updateMatrix()
  const here = isLong(p.on) ? { x: p.at, z: spot.position.z } : { x: spot.position.x, z: p.at }
  const [near] = chimneys.sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z))
  return near ? at.set(near.x, house.roof.heightAt(near.z), near.z) : null
}

function standFor(house: House, p: Placed) {
  const g = new THREE.Group()
  if (!('on' in p)) {
    g.position.set(p.x, FLOOR, p.z)
    g.rotation.y = p.turn ?? 0
    return g
  }
  g.copy(againstWall(house, p.on))
  if (isLong(p.on)) g.position.x = p.at
  else g.position.z = p.at
  g.position.y = FLOOR
  return g
}

function furnish(build: Build, room: Room) {
  const { house, paints } = build, always = new THREE.Group(), hung = new Map<string, THREE.Group>(), fires: THREE.Vector3[] = [], spots: Record<string, THREE.Vector3> = {}
  for (const [name, p] of Object.entries(room)) {
    const at = standFor(house, p), over = at.clone(), flue = flueOf(house, p)
    at.updateMatrixWorld(true)
    const piece: Piece = DRAWN[p.kind]({ r: house.random(name), paints, size: sizeOf(p), place: p, flue: flue && at.worldToLocal(flue), top: innerTop(house) - FLOOR })
    if (piece.stand.length) at.add(...piece.stand)
    always.add(at)
    if (piece.fire) fires.push(at.localToWorld(piece.fire))
    if (piece.spot) spots[name] = at.localToWorld(piece.spot)
    if (!piece.hang || !('on' in p)) continue
    over.add(...piece.hang)
    hung.set(p.on, (hung.get(p.on) ?? new THREE.Group()).add(over))
  }
  return { always, hung, fires, spots }
}

function facesOf(build: Build, hung: Map<string, THREE.Group>, leaves: THREE.Group[]) {
  const faces: Face[] = [...SIDES.map((s) => wallFace(build, s)), slopeFace(build, 1), slopeFace(build, -1)]
  for (const f of faces) if (hung.has(f.name)) f.group.add(hung.get(f.name)!)
  for (const p of build.house.parts) if (p.kind === 'door') {
    const leaf = new THREE.Group()
    leaves.push(leaf)
    leaf.name = p.name
    faces.find((f) => f.name === p.side)!.group.add(leaf)
  }
  return faces
}

const behindFurniture = (room: Room): Build['busy'] => (side, x) =>
  Object.values(room).some((p) => 'on' in p && p.on === side && sizeOf(p).tall > TALL && Math.abs(x - rightward(side) * p.at) < sizeOf(p).wide / 2 + 0.1)

export function makeInside(site: Site, room: Room, alike: Alike) {
  const wrong = roomProblems(site.house, room)
  if (wrong.length) throw new Error(`room: ${wrong.join('; ')}`)
  const paints: RoomPaints = makeRoomPaints(), group = new THREE.Group(), fire = makeFire(ROOM_FIRE), halo = glow('#ff9d45', 1.5, 0), at = new THREE.Vector3()
  let faces: Face[] = [], leaves: THREE.Group[] = [], content = new THREE.Group(), always = new THREE.Group(), hearth = new THREE.Vector3(0, FLOOR, 0), spots: Record<string, THREE.Vector3> = {}
  for (const log of fire.logs.children) log.visible = true
  const boxes = Object.values(room).map((p) => ({ ...boxOf(site.house, p), round: sizeOf(p).round }))

  function draw() {
    content.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); if (o instanceof THREE.Mesh) o.geometry.dispose() })
    content.removeFromParent()
    const { house, recipe } = site, build = { house, recipe, paints, busy: behindFurniture(room) }, made = furnish(build, room)
    leaves = []
    faces = facesOf(build, made.hung, leaves)
    always = made.always
    always.add(floor(build))
    for (const leaf of leaves) doorLeaf({ group: leaf, paints: site.paints }, house.part(leaf.name)!)
    for (const leaf of leaves) { leaf.add(leafBack(paints)); leaf.userData.moves = true }
    content = new THREE.Group()
    content.add(always, ...faces.map((f) => f.group))
    hearth = made.fires[0] ?? hearth
    spots = made.spots
    fire.group.position.copy(hearth)
    halo.position.copy(hearth).add(at.set(0, 0.45, 0.1))
    fire.group.visible = halo.visible = made.fires.length > 0
    for (const g of [always, ...faces.map((f) => f.group)]) mergeStill(g, { alike })
    for (const leaf of leaves) { leaf.userData.moves = false; mergeStill(leaf, { alike }) }
    group.add(content)
  }
  draw()
  group.add(fire.group, halo)
  return {
    group, boxes, inside: insideOf(site.house), pane: paints.pane, hearth: () => hearth, spot: (name: string) => spots[name], leaves: () => leaves, redraw: draw,
    look(eye: THREE.Vector3, full: boolean) {
      const here = group.worldToLocal(at.copy(eye))
      for (const f of faces) f.group.visible = here.clone().sub(f.from).dot(f.into) > SHOWN
      always.visible = full
      fire.group.visible = full
    },
    burn(on: number, time: number, night: number) {
      const flick = 1 + Math.sin(time * 5.3) * 0.06 + Math.sin(time * 9.1 + Math.sin(time * 3.7) * 2) * 0.06
      fire.set(on, time)
      ;(halo.material as THREE.SpriteMaterial).opacity = on * (0.2 + night * 0.12) * flick
      return on * flick
    },
  }
}
export type Inside = ReturnType<typeof makeInside>
