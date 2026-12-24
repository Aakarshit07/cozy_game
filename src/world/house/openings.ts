import * as THREE from 'three'
import { place, type Part } from '../../../engine/kit/index.ts'
import { box, mesh, pick } from '../bits.ts'
import { DOORWAY, GLASS, STEP } from './measure.ts'
import type { Site } from './site.ts'

const ARCH = { radius: 0.79, y: 1.42, stones: 10, ivy: 34 }
const LEAF = { out: 0.05, thick: 0.06, open: 1.52 }
const DOOR_FRAME = { y: 0.05, wide: 1.28, tall: 2.06, deep: 0.05 }
const WINDOW_FRAME = { wide: 1.14, tall: 1.08, deep: 0.14, soft: 0.02 }
const FLOWER_BOX = { sprigs: 74, green: 42, yellow: '#f6d068' }

export function hang({ group }: Pick<Site, 'group'>, part: Part, y: number, out: number) {
  const on = new THREE.Group(), p = place(part, 0, out)
  on.position.set(p.x, y, p.z)
  on.rotation.y = part.turn
  on.updateMatrix()
  group.add(on)
  return on
}

function arch(w: number, h: number, depth: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0)
  s.lineTo(w / 2, 0)
  s.lineTo(w / 2, h - w / 2)
  s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
  s.lineTo(-w / 2, 0)
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 18 })
}

export function doorFrame(deep = DOOR_FRAME.deep, tighter = 0) {
  const r = DOOR_FRAME.wide / 2, high = DOOR_FRAME.tall - r, inner = DOORWAY.wide / 2 - tighter, spring = DOORWAY.y + DOORWAY.tall - DOORWAY.wide / 2 - DOOR_FRAME.y, s = new THREE.Shape()
  s.moveTo(-r, 0)
  s.lineTo(-inner, 0)
  s.lineTo(-inner, spring)
  s.absarc(0, spring, inner, Math.PI, 0, true)
  s.lineTo(inner, 0)
  s.lineTo(r, 0)
  s.lineTo(r, high)
  s.absarc(0, high, r, 0, Math.PI, false)
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 9 }).translate(0, DOOR_FRAME.y, 0)
}

export const doorstep = (paints: Site['paints']) => [mesh(box(STEP.wide, STEP.tall, STEP.deep, 0.08), paints.step, 0, STEP.y, STEP.out), mesh(box(1.0, 0.03, 0.42, 0.01), paints.mat, 0, 0.165, 0.52)]

export function door(site: Site, part: Part) {
  const { paints } = site, on = hang(site, part, 0, 0)
  on.add(mesh(doorFrame(), paints.beam))
  on.add(...doorstep(paints))
  doorStones(site, part)
  doorIvy(site, part)
}

export function doorLeaf({ group, paints }: Pick<Site, 'group' | 'paints'>, part: Part) {
  const edge = -DOORWAY.wide / 2, at = place(part, edge, LEAF.out), on = new THREE.Group()
  group.position.set(at.x, 0, at.z)
  group.rotation.y = part.turn + (part.state === 'open' ? LEAF.open : 0)
  on.position.set(-edge, 0, -LEAF.out)
  on.add(mesh(arch(DOORWAY.wide, DOORWAY.tall, LEAF.thick), paints.door, 0, DOORWAY.y, LEAF.out))
  for (const x of [-0.33, -0.11, 0.11, 0.33]) on.add(mesh(new THREE.BoxGeometry(0.018, 1.72 - Math.abs(x) * 0.4, 0.02), paints.groove, x, 0.98, 0.135))
  for (const y of [0.5, 1.4]) on.add(mesh(box(0.8, 0.07, 0.03, 0.01), paints.iron, -0.1, y, 0.145))
  on.add(mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 18), paints.brass, 0.38, 1, 0.17))
  group.add(on)
}

function doorStones({ house, recipe: { colours }, heaps }: Site, part: Part) {
  const r = house.random(part.name)
  for (let i = 0; i <= ARCH.stones; i++) {
    const a = (i / ARCH.stones) * Math.PI, p = place(part, Math.cos(a) * ARCH.radius, 0.07)
    heaps.stones.add([p.x, ARCH.y + Math.sin(a) * ARCH.radius, p.z], [0, part.turn, a - Math.PI / 2], [0.23, 0.29, 0.3], pick(r, colours.stones), 1.04)
  }
  for (const s of [-1, 1]) for (let y = 0.14, i = 0; y < 1.35; y += 0.25, i++) {
    const long = i % 2, p = place(part, s * (ARCH.radius + long * 0.04), 0.07)
    heaps.stones.add([p.x, y + 0.1, p.z], [0, part.turn, 0], [0.28 + long * 0.08, 0.24, 0.3], pick(r, colours.stones), 1.02)
  }
}

function doorIvy({ house, recipe: { colours }, heaps }: Site, part: Part) {
  const r = house.random(`${part.name} ivy`), up = new THREE.Vector3(0, 1, 0), long = part.side === 'front' || part.side === 'back'
  const lamps = house.parts.filter((p) => p.kind === 'lantern' && p.side === part.side).map((p) => place(p, 0, 0.3))
  for (let i = 0; i < ARCH.ivy; i++) {
    const a = r() * Math.PI * 0.95 + 0.1, away = 0.97 + (r() - 0.5) * 0.24, y = 1.44 + Math.sin(a) * away
    const spot = place(part, Math.cos(a) * away, 0.24 + r() * 0.1), p = new THREE.Vector3(spot.x, y, spot.z)
    const n = new THREE.Vector3((r() - 0.5) * 0.8, 0.4, 1).normalize().applyAxisAngle(up, part.turn)
    if (long && y > house.roof.heightAt(p.z) - 0.12) continue
    if (lamps.some((l) => Math.hypot(l.x - p.x, l.z - p.z) < 0.34 && Math.abs(LAMP.y - p.y) < LAMP.room)) continue
    heaps.leaves.stick(p, n, r() * 6.28, 0.75 + r() * 0.6, pick(r, colours.leaves), 0.85 + r() * 0.35)
    if (r() < 0.3) heaps.roses.stick(p.addScaledVector(n, 0.07), n, r() * 6, 0.9 + r() * 0.7, pick(r, colours.roses))
  }
}

const LAMP = { y: 1.86, room: 0.38 }
export function lantern(site: Site, part: Part) {
  const { group, paints: { lampGlass, iron }, lamps } = site, on = hang(site, part, 1.82, 0.3)
  on.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 8), lampGlass), mesh(new THREE.ConeGeometry(0.13, 0.12, 8), iron, 0, 0.16, 0))
  on.add(mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 8), iron, 0, -0.11, 0), mesh(box(0.03, 0.03, 0.3, 0.01), iron, 0, 0.26, -0.12), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), iron, 0, 0.235, 0), mesh(box(0.09, 0.16, 0.03, 0.01), iron, 0, 0.24, -0.27))
  const lamp = new THREE.PointLight('#ffb765', 0, 10, 1.5), p = place(part, 0.52, 1.5)
  lamp.position.set(p.x, 1.75, p.z)
  lamps.push(lamp)
  group.add(lamp)
}

const square = (w: number, h: number) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => new THREE.Vector2(x / 2, y / 2))
export function windowFrame({ wide, tall, deep, soft } = WINDOW_FRAME) {
  const s = new THREE.Shape(square(wide - 2 * soft, tall - 2 * soft))
  s.holes.push(new THREE.Path(square(GLASS.wide + 2 * soft - 0.02, GLASS.tall + 2 * soft - 0.02)))
  return new THREE.ExtrudeGeometry(s, { depth: deep - 2 * soft, bevelEnabled: true, bevelSize: soft, bevelThickness: soft, bevelSegments: 1 }).translate(0, 0, soft - deep / 2)
}
function sheer(m: THREE.Mesh) {
  m.castShadow = false
  return m
}

export function window(site: Site, part: Part) {
  const { paints: { beam, pane, lead, wood } } = site, on = hang(site, part, GLASS.y, GLASS.out)
  on.add(mesh(windowFrame(), beam), sheer(mesh(box(GLASS.wide, GLASS.tall, 0.16, 0.02, 1), pane, 0, 0, 0.01)))
  on.add(sheer(mesh(new THREE.PlaneGeometry(GLASS.wide, GLASS.tall), lead, 0, 0, 0.1)))
  on.add(mesh(box(0.05, 0.86, 0.06, 0.015, 1), beam, 0, 0, 0.13), mesh(box(0.92, 0.05, 0.06, 0.015, 1), beam, 0, 0.08, 0.13))
  on.add(mesh(box(1.34, 0.12, 0.28, 0.04, 1), beam, 0, 0.6, 0.07), mesh(box(1.26, 0.25, 0.3, 0.04, 1), wood, 0, -0.68, 0.2))
  on.add(shutter(site, -1, false))
  flowerBox(site, part, on.matrix)
}

export function looseShutter(site: Site, part: Part) {
  hang(site, part, GLASS.y, GLASS.out).add(shutter(site, 1, part.state === 'broken'))
}

function shutter({ paints }: Site, side: number, broken: boolean) {
  const s = new THREE.Group()
  s.add(mesh(box(0.44, 1.02, 0.05, 0.02, 1), paints.door))
  for (let i = 0; i < 6; i++) s.add(mesh(box(0.34, 0.09, 0.04, 0.015, 1), paints.door, 0, -0.38 + i * 0.152, 0.03))
  s.position.set(side * 0.82, broken ? -0.13 : 0, 0.09)
  s.rotation.z = broken ? -0.3 : 0
  return s
}

function flowerBox({ house, recipe: { colours }, heaps }: Site, part: Part, at: THREE.Matrix4) {
  const r = house.random(part.name), n = new THREE.Vector3(), p = new THREE.Vector3(), petals = [...colours.roses, FLOWER_BOX.yellow]
  for (let i = 0; i < FLOWER_BOX.sprigs; i++) {
    n.set((r() - 0.5) * 1.4, 0.4 + r() * 0.6, 0.3 + r() * 0.8).normalize().transformDirection(at)
    p.set((r() - 0.5) * 1.24, -0.52 + r() * 0.2 - (r() < 0.25 ? r() * 0.3 : 0), 0.24 + r() * 0.16).applyMatrix4(at)
    if (i < FLOWER_BOX.green) heaps.leaves.stick(p, n, r() * 6.28, 0.7 + r() * 0.5, pick(r, colours.leaves), 0.9 + r() * 0.3)
    else heaps.roses.stick(p.addScaledVector(n, 0.05), n, r() * 6.28, 0.75 + r() * 0.5, pick(r, petals))
  }
}
