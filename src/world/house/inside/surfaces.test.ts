import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { SIDES, seeded } from '../../../../engine/kit/index.ts'
import { inspectShape } from '../../../../engine/perf/index.ts'
import { stressHouse } from '../../../../tools/stress-house.ts'
import { planHouse } from '../check.ts'
import { designHouse } from '../design.ts'
import { COTTAGE_RECIPE, type HouseRecipe } from '../recipe.ts'
import type { RoomPaints } from './paints.ts'
import { floor, slopeFace, wallFace, type Build } from './surfaces.ts'

const paint = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), sheer = new THREE.MeshBasicMaterial()
const paints = { plaster: paint, bits: paint, patches: paint, stripes: paint, pane: sheer, lead: sheer, tint: () => paint } as unknown as RoomPaints
const build = (recipe: HouseRecipe): Build => ({ house: planHouse(recipe), recipe, paints, busy: () => false })
const down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0), ray = new THREE.Raycaster()
const hits = (from: THREE.Vector3, along: THREE.Vector3, on: THREE.Object3D[]) => { ray.set(from, along); return ray.intersectObjects(on).length > 0 }
function drawn(...groups: THREE.Group[]) {
  for (const g of groups) g.updateMatrixWorld(true)
  return groups
}

test('the floor and a whole roof have no gaps in 60 houses', () => {
  for (let seed = 1; seed <= 30; seed++) for (const recipe of [designHouse(seed), stressHouse(seed)]) {
    const b = build({ ...recipe, states: { ...recipe.states, roof: 'whole' } }), { size: { width, depth, height } } = b.house, r = seeded(seed), roof = drawn(slopeFace(b, 1).group, slopeFace(b, -1).group), ground = drawn(floor(b))
    for (let i = 0; i < 60; i++) {
      const at = new THREE.Vector3((r() - 0.5) * (width - 0.44), height * 0.5, (r() - 0.5) * (depth - 0.5))
      assert.ok(hits(at, up, roof), `house ${seed}: sky through the roof at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
      assert.ok(hits(at, down, ground), `house ${seed}: no floor at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
    }
  }
})

test('the sky shows through a torn roof and nowhere through a mended one', () => {
  const { tear } = COTTAGE_RECIPE, sky = (state: string) => {
    const b = build(COTTAGE_RECIPE)
    b.house.part('roof')!.state = state
    const roof = drawn(slopeFace(b, 1).group, slopeFace(b, -1).group), { out } = b.house.roof.at(tear!.down)
    let open = 0
    for (let i = 0; i < 400; i++) if (!hits(new THREE.Vector3(tear!.at - 0.5 + (i % 20) / 20, 1, out - 0.3 + Math.floor(i / 20) * 0.03), up, roof)) open++
    return open
  }
  assert.ok(sky('torn') > 80)
  assert.equal(sky('whole'), 0)
})

test('every shape of the room is whole', () => {
  const b = build(COTTAGE_RECIPE)
  for (const g of drawn(...SIDES.map((s) => wallFace(b, s).group), slopeFace(b, 1).group, slopeFace(b, -1).group, floor(b))) g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const { position, normal } = o.geometry.attributes, { empty, broken, unlit } = inspectShape({ position: position.array, normal: normal.array, index: o.geometry.index?.array })
    assert.deepEqual({ empty, broken, unlit }, { empty: 0, broken: 0, unlit: 0 })
  })
})
