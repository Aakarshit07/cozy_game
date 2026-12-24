import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { SIDES, isLong, place, seeded, type House, type Side } from '../../../engine/kit/index.ts'
import { stressHouse } from '../../../tools/stress-house.ts'
import { planHouse } from './check.ts'
import { designHouse } from './design.ts'
import { WALL, isOpen, openingsOf, slabLength } from './measure.ts'
import { COTTAGE_RECIPE, type HouseRecipe } from './recipe.ts'
import { shellPieces } from './shell.ts'

const SAMPLES = 220, EDGE = 0.012, both = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
const CURVED = 9 * Math.sin(Math.PI / 18)
const pieces = (house: House) => shellPieces(house).map(({ side, geometry }) => Object.assign(new THREE.Mesh(geometry, both), { userData: { side } }))

function facesAreFull(house: House, all: THREE.Mesh[]) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), { size: { depth, height, rise } } = house
  for (const side of SIDES) {
    const wall = house.part(`${side} wall`)!, s = Math.sin(wall.turn), z = Math.cos(wall.turn), long = slabLength(house, side), piece = all.find((m) => m.userData.side === side)!
    const holes = openingsOf(house, side).reduce((sum, o) => sum + o.wide * (o.to - o.from) - (o.kind === 'door' ? (o.wide / 2) ** 2 * (2 - CURVED) : 0), 0)
    const gable = isLong(side) ? 0 : (long * rise * (1 - long / depth) + (long * long * rise) / depth / 2)
    let faces = 0
    const { position: p } = piece.geometry.attributes
    for (let i = 0; i < p.count; i += 3) {
      const area = b.fromBufferAttribute(p, i + 1).sub(a.fromBufferAttribute(p, i)).cross(c.fromBufferAttribute(p, i + 2).sub(a))
      faces += Math.max(0, area.x * s + area.z * z) / 2
    }
    assert.ok(Math.abs(faces - (long * height + gable - holes)) < 0.001, `the ${side} wall has ${faces.toFixed(3)} of ${(long * height + gable - holes).toFixed(3)}`)
  }
}
function holesMatch(house: House, side: Side, r: () => number, all: THREE.Mesh[]) {
  const wall = house.part(`${side} wall`)!, half = slabLength(house, side) / 2, openings = openingsOf(house, side), ray = new THREE.Raycaster()
  for (let i = 0; i < SAMPLES; i++) {
    const near = i % 3 === 0 && openings.length ? openings[i % openings.length] : null
    const u = near ? near.at + (r() - 0.5) * near.wide * 1.3 : (r() * 2 - 1) * (half - 0.01), y = near ? near.from + r() * (near.to - near.from) * 1.1 : 0.01 + r() * (house.size.height - 0.02)
    const open = openings.some((o) => isOpen(o, u, y)), spots = [[EDGE, 0], [-EDGE, 0], [0, EDGE], [0, -EDGE]]
    if (Math.abs(u) > half || y < 0.01 || spots.some(([a, b]) => openings.some((o) => isOpen(o, u + a, y + b)) !== open)) continue
    const at = place(wall, u, 0.5), s = Math.sin(wall.turn), c = Math.cos(wall.turn)
    ray.set(new THREE.Vector3(at.x, y, at.z), new THREE.Vector3(-s, 0, -c))
    ray.far = 0.5 + WALL + 0.1
    assert.equal(ray.intersectObjects(all).length > 0, !open, `${side} wall at ${u.toFixed(2)}, ${y.toFixed(2)} should be ${open ? 'open' : 'closed'}`)
  }
}
function nothingLeaks(house: House, r: () => number, all: THREE.Mesh[]) {
  const { size: { width, depth }, roof } = house, ray = new THREE.Raycaster(), from = new THREE.Vector3(), way = new THREE.Vector3(), hit = new THREE.Vector3()
  for (let i = 0; i < SAMPLES; i++) {
    from.set((r() - 0.5) * (width - 1), 0.3 + r() * 2, (r() - 0.5) * (depth - 1))
    way.set(r() - 0.5, (r() - 0.5) * 0.9, r() - 0.5).normalize()
    ray.set(from, way)
    if (ray.intersectObjects(all).length) continue
    const out = Math.min((Math.sign(way.x) * (width / 2) - from.x) / way.x, (Math.sign(way.z) * (depth / 2) - from.z) / way.z)
    hit.copy(from).addScaledVector(way, out)
    const inner = hit.clone().addScaledVector(way, -WALL / Math.max(Math.abs(way.x), Math.abs(way.z)))
    if (hit.y < 0 || inner.y < 0 || inner.y > roof.heightAt(inner.z) - 0.02 || hit.y > roof.heightAt(hit.z) - 0.02) continue
    const side = SIDES.find((s) => Math.abs((isLong(s) ? hit.z * 2 / depth : hit.x * 2 / width) - (s === 'front' || s === 'right' ? 1 : -1)) < 1e-6)!
    const wall = house.part(`${side} wall`)!, u = Math.cos(wall.turn) * (hit.x - wall.x) - Math.sin(wall.turn) * (hit.z - wall.z)
    assert.ok(openingsOf(house, side).some((o) => isOpen(o, u, hit.y)), `daylight through the ${side} wall at ${u.toFixed(2)}, ${hit.y.toFixed(2)}`)
  }
}
function sound(recipe: HouseRecipe, seed: number) {
  const house = planHouse(recipe), all = pieces(house), r = seeded(seed)
  facesAreFull(house, all)
  for (const side of SIDES) holesMatch(house, side, r, all)
  nothingLeaks(house, r, all)
}

test('the walls have a hole at every opening and nowhere else, for 200 designed houses', () => {
  sound(COTTAGE_RECIPE, 1)
  for (let seed = 1; seed <= 200; seed++) try { sound(designHouse(seed), seed) } catch (e) { throw new Error(`seed ${seed}: ${(e as Error).message}`) }
})
test('and for 200 houses with every setting at its limits', () => {
  for (let seed = 0; seed < 200; seed++) try { sound(stressHouse(seed), seed) } catch (e) { throw new Error(`seed ${seed}: ${(e as Error).message}`) }
})
