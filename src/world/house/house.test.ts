import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { seeded, shingles, type Recipe, type Side } from '../../../engine/kit/index.ts'
import { inspectShape } from '../../../engine/perf/index.ts'
import { SECOND_HOUSE } from '../../../tools/second-house.ts'
import { Bits } from '../bits.ts'
import { assemble } from './assemble.ts'
import { COTTAGE_RECIPE, kit, type HouseRecipe } from './recipe.ts'
import type { Heaps, Paints, Site } from './site.ts'

const HEAPS = ['stones', 'tiles', 'leaves', 'vine', 'stems', 'roses'] as const
const SIZES = { width: [5, 9], depth: [4, 6], height: [2.7, 3.6], rise: [1.8, 3.6], eaves: [0.4, 0.7] }
const BESIDE = 0.29
const bare = new THREE.MeshBasicMaterial(), unit = new THREE.BoxGeometry()

const paints = () => new Proxy({} as Record<string, THREE.Material>, { get: (all, name: string) => (all[name] ??= Object.assign(new THREE.MeshBasicMaterial(), { name })) }) as unknown as Paints
const build = (recipe: HouseRecipe) => assemble(recipe, paints(), Object.fromEntries(HEAPS.map((h) => [h, new Bits(unit, bare)])) as Heaps)
function pieces(bits: Bits) {
  const mesh = bits.build(false)
  return Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m })
}
const print = (site: Site) => HEAPS.map((h) => [...site.heaps[h].build(false).instanceMatrix.array].join()).join('|')
const isChimney = (stone: THREE.Matrix4) => Math.abs(new THREE.Vector3().setFromMatrixColumn(stone, 0).length() - 0.43) < 1e-6
const boundsOf = (m: THREE.Matrix4) => new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5)).applyMatrix4(m)

function varied(seed: number): HouseRecipe {
  const r = seeded(seed), size = Object.fromEntries(Object.entries(SIZES).map(([k, [a, b]]) => [k, a + r() * (b - a)])) as Recipe['size']
  const recipe: HouseRecipe = { ...COTTAGE_RECIPE, seed, size, seeds: {}, states: {}, tear: undefined, tuck: undefined, bricks: {}, parts: {} }
  const offer = (name: string, kind: string, on: Side) => {
    const next = { ...recipe, parts: { ...recipe.parts, [name]: { kind, on, at: (r() - 0.5) * (on === 'front' || on === 'back' ? size.width : size.depth) } } }
    if (!kit.problems(next).length) recipe.parts = next.parts
  }
  recipe.parts.door = { kind: 'door', on: 'front', at: (r() - 0.5) * (size.width - 2.2) }
  recipe.parts.chimney = { kind: 'chimney', on: 'roof', x: (r() - 0.5) * (size.width - 1.2), z: (r() - 0.5) * (size.depth - 1.2) }
  for (let i = 0; i < 24; i++) offer(`part ${i}`, ['window', 'post', 'lantern', 'door'][i % 4], (['front', 'right', 'left', 'back'] as const)[(r() * 4) | 0])
  return recipe
}

function wallsAreClosed({ house, heaps }: Site) {
  const stones = pieces(heaps.stones).map(boundsOf), at = new THREE.Vector3()
  for (const side of ['front', 'right', 'left', 'back'] as const) {
    const wall = house.part(`${side} wall`)!, long = side === 'front' || side === 'back'
    for (const y of [0.1, 0.3]) for (let u = -wall.width / 2; u <= wall.width / 2; u += 0.05) {
      at.set(long ? u : wall.x, y, long ? wall.z : u)
      const beside = [-BESIDE, 0, BESIDE].some((d) => house.inHole(side, long ? { ...at, x: u + d } : { ...at, z: u + d }))
      if (!beside) assert.ok(stones.some((s) => s.distanceToPoint(at) < 0.04), `gap in the ${side} wall at ${u.toFixed(2)}, ${y}`)
    }
  }
}
function roofIsClosed({ house: { roof, size }, heaps }: Site, r: () => number) {
  const tiles = pieces(heaps.tiles).map((m) => m.invert()), p = new THREE.Vector3(), way = new THREE.Vector3()
  for (let i = 0; i < 120; i++) {
    const side = i % 2 ? 1 : -1, spot = roof.at(0.1 + r() * (roof.length - 0.2), 1), x = (r() - 0.5) * (size.width + 0.6)
    const hit = tiles.some((m) => {
      p.set(x, spot.y, side * spot.out).applyMatrix4(m)
      way.set(0, -Math.cos(roof.slope), -side * Math.sin(roof.slope)).transformDirection(m)
      const t = -p.y / way.y
      return Math.abs(p.x + way.x * t) < 0.62 && Math.abs(p.z + way.z * t) < 0.55
    })
    assert.ok(hit, `gap in the roof at ${x.toFixed(2)}, ${spot.y.toFixed(2)}`)
  }
}
function chimneyStands({ house, heaps }: Site) {
  const c = house.part('chimney')!, own = pieces(heaps.stones).filter(isChimney).map(boundsOf)
  own.sort((a, b) => a.min.y - b.min.y)
  assert.ok(own[0].min.y < house.roof.heightAt(Math.abs(c.z) + 0.43), 'the chimney floats')
  assert.ok(own.at(-1)!.max.y >= house.roof.ridge + 0.7 - 0.02, 'the chimney is too low')
  let top = own[0].min.y
  for (const b of own) { assert.ok(b.min.y < top + 0.03, 'a chimney stone floats'); top = Math.max(top, b.max.y) }
}
function openingsAreClear({ house, group }: Site) {
  const frames: { name: string; side?: Side; box: THREE.Box3 }[] = [], glass = new THREE.Box3()
  group.updateMatrixWorld(true)
  for (const part of house.parts) if (part.kind === 'window' || part.kind === 'door') {
    const holder = group.children.find((g) => g.type === 'Group' && Math.hypot(g.position.x - part.x, g.position.z - part.z) < 0.05)!
    const box = new THREE.Box3()
    for (const m of holder.children) if (m instanceof THREE.Mesh && ['beam', 'pane'].includes(m.material.name)) box.union(glass.setFromObject(m))
    frames.push({ name: part.name, side: part.side, box })
    const long = part.side === 'front' || part.side === 'back', [min, max] = long ? [box.min.x, box.max.x] : [box.min.z, box.max.z]
    assert.ok(Math.max(-min, max) < (long ? house.size.width : house.size.depth) / 2 - 0.19, `${part.name} is over a corner`)
    assert.ok(box.max.y < house.size.height, `${part.name} is taller than the wall`)
  }
  frames.forEach((a, i) => { for (const b of frames.slice(i + 1)) if (a.side === b.side) assert.ok(!a.box.intersectsBox(b.box), `${a.name} is over ${b.name}`) })
}
function shapesAreWhole({ group }: Site) {
  group.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return
    const { attributes, index } = m.geometry, { empty, broken, unlit, insideOut } = inspectShape({ position: attributes.position.array, normal: attributes.normal.array, index: index?.array })
    assert.deepEqual([empty, broken, unlit, insideOut], [0, 0, 0, 0], m.material.name)
  })
}
function timberIsUnderTheRoof({ house, group, heaps }: Site) {
  const p = new THREE.Vector3(), under = (what: string) => assert.ok(p.y < house.roof.heightAt(p.z) + 0.1, `${what} sticks out of the roof at ${p.toArray().map((v) => v.toFixed(2))}`)
  group.updateMatrixWorld(true)
  group.traverse((m) => {
    if (!(m instanceof THREE.Mesh) || m.material.name !== 'beam') return
    const at = m.geometry.attributes.position
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld); under('a beam') }
  })
  for (const m of pieces(heaps.stones)) {
    if (isChimney(m)) continue
    const b = boundsOf(m)
    p.set(0, b.max.y, Math.max(Math.abs(b.min.z), Math.abs(b.max.z)))
    under('a stone')
  }
}

test('the cottage and the second house follow the rules', () => {
  assert.deepEqual(kit.problems(COTTAGE_RECIPE), [])
  assert.deepEqual(kit.problems(SECOND_HOUSE), [])
  for (const recipe of [{ ...COTTAGE_RECIPE, states: {} }, SECOND_HOUSE]) {
    const site = build(recipe)
    wallsAreClosed(site)
    roofIsClosed(site, seeded(1))
    openingsAreClear(site)
    shapesAreWhole(site)
  }
  timberIsUnderTheRoof(build(SECOND_HOUSE))
})
test('200 seeds and sizes each give a sound house', () => {
  const kinds: Record<string, number> = {}
  for (let seed = 0; seed < 200; seed++) {
    const recipe = varied(seed), site = build(recipe)
    for (const p of Object.values(recipe.parts)) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1
    assert.ok(HEAPS.every((h) => pieces(site.heaps[h]).every((m) => m.elements.every(Number.isFinite))))
    try {
      wallsAreClosed(site)
      roofIsClosed(site, seeded(seed))
      chimneyStands(site)
      openingsAreClear(site)
      if (seed % 20 === 0) shapesAreWhole(site)
      timberIsUnderTheRoof(site)
    } catch (e) { throw new Error(`seed ${seed}: ${(e as Error).message}`) }
  }
  assert.ok(kinds.window > 300 && kinds.door > 300, JSON.stringify(kinds))
})
test('the same seed gives the same house, another seed another one', () => {
  for (let seed = 0; seed < 200; seed += 20) {
    assert.equal(print(build(varied(seed))), print(build(varied(seed))))
    assert.notEqual(print(build(SECOND_HOUSE)), print(build({ ...SECOND_HOUSE, seed })))
  }
})
test('mending the roof only adds tiles, and moves nothing but the loose ones beside the hole', () => {
  const [torn, whole] = [COTTAGE_RECIPE, { ...COTTAGE_RECIPE, states: {} }].map(build)
  const where = (s: Site) => pieces(s.heaps.tiles).map((m) => [12, 13, 14].map((i) => m.elements[i].toFixed(5)).join())
  const [before, after] = [where(torn), where(whole)].map((l) => new Set(l))
  const { roof } = whole.house, caps = Math.round(roof.width / 0.395)
  assert.equal(after.size, [...shingles(roof.width, roof.length, 0.2586, 0.2513, 0.22)].length * 2 + caps)
  assert.ok(before.size < after.size)
  for (const tile of before) assert.ok(after.has(tile))
  for (const h of HEAPS) if (h !== 'tiles') assert.equal(torn.heaps[h].count, whole.heaps[h].count)
})
test('a torn roof has to say where', () => {
  assert.throws(() => build({ ...SECOND_HOUSE, states: { roof: 'torn' } }), /does not say where/)
})
