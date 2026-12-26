import * as THREE from 'three'
import { mergeStill } from '../../../engine/perf/merge.three.ts'
import { box, mesh } from '../../world/bits'
import { lambert } from '../../world/mist'
import { HOUSES, doorOf } from '../../world/neighbours'
import { besideHouse, height } from '../../world/terrain'
import type { Line } from '../opening/lines'
import { alike } from '../stage'

const NEAR = 1.35, ROLL = 1.6
type Look = { id: string; house: number; x: number; z: number; turn: number; label: string; line: Line; make: () => THREE.Group }

function marks() {
  const g = new THREE.Group(), pale = lambert({ color: '#c9a877' }), dark = lambert({ color: '#4f3b2c' }), blue = lambert({ color: '#5f7fa8' }), red = lambert({ color: '#b5523f' })
  g.add(mesh(box(0.22, 1.35, 0.05, 0.015, 1), pale, 0, 0.67, 0))
  for (const [i, y] of [0.5, 0.61, 0.7, 0.84, 0.93, 1.08].entries()) g.add(mesh(box(0.11, 0.014, 0.012, 0.003, 1), i % 2 ? blue : red, i % 2 ? 0.04 : -0.04, y, 0.028))
  g.add(mesh(box(0.012, 0.66, 0.01, 0.003, 1), dark, 0, 0.79, 0.027))
  g.rotation.x = -0.14
  return g
}
function duck() {
  const g = new THREE.Group(), yellow = lambert({ color: '#e3b04b' }), beak = lambert({ color: '#c4703f' }), dark = lambert({ color: '#3b322c' }), red = lambert({ color: '#b5523f' })
  g.add(mesh(box(0.16, 0.03, 0.3, 0.01, 1), red, 0, 0.075, 0), mesh(new THREE.SphereGeometry(0.1, 16, 12).scale(0.85, 0.85, 1.3), yellow, 0, 0.165, -0.01), mesh(new THREE.SphereGeometry(0.07, 14, 10), yellow, 0, 0.285, 0.085), mesh(new THREE.ConeGeometry(0.028, 0.07, 8).rotateX(Math.PI / 2), beak, 0, 0.275, 0.17), mesh(new THREE.ConeGeometry(0.05, 0.12, 8).rotateX(-1.1), yellow, 0, 0.21, -0.14))
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.SphereGeometry(0.011, 8, 6), dark, s * 0.045, 0.305, 0.135))
    for (const z of [-0.1, 0.1]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.025, 14).rotateZ(Math.PI / 2), dark, s * 0.095, 0.05, z))
  }
  return g
}

const LOOKS: Look[] = [
  { id: 'marks', house: 0, x: doorOf(0) - 1.6, z: HOUSES[0].recipe.size.depth / 2 + 0.42, turn: 0, label: 'Look at the marks', line: 'marks', make: marks },
  { id: 'duck', house: 1, x: doorOf(1) + 2.3, z: HOUSES[1].recipe.size.depth / 2 + 1.5, turn: -0.9, label: 'Push the wooden duck', line: 'duck', make: duck },
]

export function makeLooks() {
  const group = new THREE.Group()
  const all = LOOKS.map((l) => {
    const p = besideHouse(l.house, l.x, l.z), holder = new THREE.Group(), made = l.make()
    holder.add(made)
    holder.position.set(p.x, height(p.x, p.z), p.z)
    holder.rotation.y = HOUSES[l.house].turn + l.turn
    mergeStill(holder, { alike })
    group.add(holder)
    return { ...l, x: p.x, z: p.z, holder, from: { ...p }, rolled: 0, way: 1 }
  })
  return {
    group,
    near(p: { x: number; z: number }) { return all.find((l) => Math.hypot(l.x - p.x, l.z - p.z) < NEAR) },
    push(id: string) { const l = all.find((l) => l.id === id)!; if (id === 'duck') l.rolled = l.rolled > 0 ? l.rolled : ROLL },
    update(dt: number) {
      for (const l of all) {
        if (l.rolled <= 0) continue
        l.rolled = Math.max(0, l.rolled - dt)
        const k = 1 - l.rolled / ROLL, eased = 1 - (1 - k) ** 2, far = (l.way > 0 ? eased : 1 - eased) * 0.75
        l.x = l.from.x + Math.sin(l.holder.rotation.y) * far
        l.z = l.from.z + Math.cos(l.holder.rotation.y) * far
        l.holder.position.set(l.x, height(l.x, l.z), l.z)
        if (l.rolled === 0) l.way *= -1
      }
    },
    spot: (id: string) => all.find((l) => l.id === id),
  }
}
