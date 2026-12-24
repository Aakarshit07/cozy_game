import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { OBB } from 'three/addons/math/OBB.js'
import { seeded, shingles, type Side } from '../../../engine/kit/index.ts'
import { inspectShape } from '../../../engine/perf/index.ts'
import { SECOND_HOUSE } from '../../../tools/second-house.ts'
import { stressHouse } from '../../../tools/stress-house.ts'
import { Bits } from '../bits.ts'
import { assemble, drawSection } from './assemble.ts'
import { houseProblems } from './check.ts'
import { COTTAGE_RECIPE, type HouseRecipe } from './recipe.ts'
import { designHouse } from './design.ts'
import type { Heaps, Paints, Site } from './site.ts'

const HEAPS = ['stones', 'tiles', 'leaves', 'vine', 'stems', 'roses'] as const
const BESIDE = 0.29, ON_THE_BASE = 0.72
const bare = new THREE.MeshBasicMaterial(), unit = new THREE.BoxGeometry()

const paints = () => new Proxy({} as Record<string, THREE.Material>, {
  get: (all, name: string) => (all[name] ??= Object.assign(new THREE.MeshBasicMaterial(), { name })),
}) as unknown as Paints
const heaps = () => Object.fromEntries(HEAPS.map((h) => [h, new Bits(unit, bare)])) as Heaps
const build = (recipe: HouseRecipe) => assemble(recipe, paints(), heaps()).site
function pieces(bits: Bits) {
  const mesh = bits.build(false)
  return Array.from({ length: mesh.count }, (_, i) => { const m = new THREE.Matrix4(); mesh.getMatrixAt(i, m); return m })
}
const print = (site: Site) => HEAPS.map((h) => [...site.heaps[h].build(false).instanceMatrix.array].join()).join('|')
const isChimney = (stone: THREE.Matrix4) => [0.33, 0.43, 0.53].some((w) => Math.abs(new THREE.Vector3().setFromMatrixColumn(stone, 0).length() - w) < 1e-6)
const boundsOf = (m: THREE.Matrix4) => new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5)).applyMatrix4(m)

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
function chimneysStand({ house, heaps }: Site) {
  const all = pieces(heaps.stones).filter(isChimney).map(boundsOf), middle = new THREE.Vector3()
  for (const c of house.parts.filter((p) => p.kind === 'chimney')) {
    const own = all.filter((b) => b.getCenter(middle) && Math.max(Math.abs(middle.x - c.x), Math.abs(middle.z - c.z)) < 0.35)
    own.sort((a, b) => a.min.y - b.min.y)
    assert.ok(own[0].min.y < house.roof.heightAt(Math.abs(c.z) + 0.43), `${c.name} floats`)
    assert.ok(own.at(-1)!.max.y >= house.roof.ridge + 0.7 - 0.02, `${c.name} is too low`)
    let top = own[0].min.y
    for (const b of own) { assert.ok(b.min.y < top + 0.03, `a stone of ${c.name} floats`); top = Math.max(top, b.max.y) }
  }
}
const isTimber = (m: THREE.Object3D): m is THREE.Mesh<THREE.BufferGeometry, THREE.Material> => m instanceof THREE.Mesh && m.material.name === 'beam'
function boxOf(m: THREE.Mesh) {
  m.geometry.computeBoundingBox()
  return new OBB().fromBox3(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
}
function timbersTouch({ house, group }: Site) {
  group.updateMatrixWorld(true)
  const beams = group.children.filter(isTimber), boxes = beams.map(boxOf), end = new THREE.Vector3()
  const held = (at: THREE.Vector3, own: number) =>
    at.y < ON_THE_BASE || house.roof.heightAt(at.z) - at.y < 0.25 ||
    boxes.some((b, i) => i !== own && b.clampPoint(at, new THREE.Vector3()).distanceTo(at) < 0.06)
  beams.forEach((beam, i) => {
    const { y } = boxes[i].halfSize, tall = y > boxes[i].halfSize.x && y > boxes[i].halfSize.z
    if (!tall) return
    for (const way of [-1, 1]) {
      end.set(0, way * y, 0).applyMatrix4(beam.matrixWorld)
      assert.ok(held(end, i), `a timber ends in the air at ${end.toArray().map((v) => v.toFixed(2))}`)
    }
  })
}
function tearIsClean({ house, recipe: { tear } }: Site, section: THREE.Group) {
  if (house.part('roof')!.state !== 'torn') return
  const rafters = section.children.filter(isTimber), end = new THREE.Vector3(), { at, down, wide, tall } = tear!
  assert.equal(rafters.length, tear!.rafters.length)
  section.updateMatrixWorld(true)
  for (const rafter of rafters) for (const way of [-1, 1]) {
    end.set(0, 0, way * boxOf(rafter).halfSize.z).applyMatrix4(rafter.matrixWorld)
    const along = Math.hypot(house.roof.ridge - end.y, end.z), edge = tall * Math.sqrt(1 - ((end.x - at) / wide) ** 2)
    const past = Math.abs(along - down) - edge
    assert.ok(past > 0 && past < 0.25, `a rafter ends ${past.toFixed(2)} past the hole`)
  }
  for (const c of house.parts) if (c.kind === 'chimney' && c.z > -0.5) {
    const x = Math.max(0, Math.abs(c.x - at) - 0.43) / wide, y = Math.max(0, Math.abs(c.z / Math.cos(house.roof.slope) - down) - 0.43) / tall
    assert.ok(Math.hypot(x, y) > 1, `${c.name} stands in the tear`)
  }
}
function shuttersAreClear({ house }: Site) {
  const flat = house.parts.filter((p) => p.side && p.kind !== 'wall')
  for (const w of flat) if (w.kind === 'window') for (const p of flat) if (p !== w && p.side === w.side) {
    const apart = Math.hypot(p.x - w.x, p.z - w.z) - p.width / 2
    assert.ok(apart > 1.04, `${p.name} is on a shutter of ${w.name}`)
  }
}
function openingsAreClear({ house, group }: Site) {
  const frames: { name: string; side?: Side; box: THREE.Box3 }[] = [], glass = new THREE.Box3()
  group.updateMatrixWorld(true)
  for (const part of house.parts) if (part.kind === 'window' || part.kind === 'door') {
    const holder = group.children.find((g) => g.type === 'Group' && Math.hypot(g.position.x - part.x, g.position.z - part.z) < 0.05)!
    const box = new THREE.Box3()
    for (const m of holder.children) if (m instanceof THREE.Mesh && ['beam', 'pane'].includes(m.material.name)) box.union(glass.setFromObject(m))
    frames.push({ name: part.name, side: part.side, box })
    const long = part.side === 'front' || part.side === 'back'
    const [min, max] = long ? [box.min.x, box.max.x] : [box.min.z, box.max.z]
    assert.ok(Math.max(-min, max) < (long ? house.size.width : house.size.depth) / 2 - 0.19, `${part.name} is over a corner`)
    assert.ok(box.max.y < house.size.height, `${part.name} is taller than the wall`)
  }
  frames.forEach((a, i) => {
    for (const b of frames.slice(i + 1)) if (a.side === b.side) assert.ok(!a.box.intersectsBox(b.box), `${a.name} is over ${b.name}`)
  })
}
function shapesAreWhole({ group }: Site) {
  group.traverse((m) => {
    if (!(m instanceof THREE.Mesh)) return
    const { attributes: { position, normal }, index } = m.geometry
    const { empty, broken, unlit, insideOut } = inspectShape({ position: position.array, normal: normal.array, index: index?.array })
    assert.deepEqual([empty, broken, unlit, insideOut], [0, 0, 0, 0], m.material.name)
  })
}
function timberIsUnderTheRoof({ house, group, heaps }: Site) {
  const p = new THREE.Vector3(), at = () => p.toArray().map((v) => v.toFixed(2))
  const under = (what: string) => assert.ok(p.y < house.roof.heightAt(p.z) + 0.1, `${what} sticks out of the roof at ${at()}`)
  group.updateMatrixWorld(true)
  group.children.filter(isTimber).forEach((m) => {
    const { position } = m.geometry.attributes
    for (let i = 0; i < position.count; i++) { p.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld); under('a beam') }
  })
  for (const m of pieces(heaps.stones)) {
    if (isChimney(m)) continue
    const b = boundsOf(m)
    p.set(0, b.max.y, Math.max(Math.abs(b.min.z), Math.abs(b.max.z)))
    under('a stone')
  }
}

test('the cottage and the second house follow the rules', () => {
  assert.deepEqual(houseProblems(COTTAGE_RECIPE), [])
  assert.deepEqual(houseProblems(SECOND_HOUSE), [])
  for (const recipe of [{ ...COTTAGE_RECIPE, states: {} }, SECOND_HOUSE]) {
    const site = build(recipe)
    wallsAreClosed(site)
    roofIsClosed(site, seeded(1))
    openingsAreClear(site)
    shapesAreWhole(site)
  }
  timberIsUnderTheRoof(build(SECOND_HOUSE))
  timbersTouch(build(SECOND_HOUSE))
  timbersTouch(build(COTTAGE_RECIPE))
})
test('200 seeds and sizes each give a sound house', () => {
  const kinds: Record<string, number> = {}, states: Record<string, number> = {}
  for (let seed = 0; seed < 200; seed++) {
    const recipe = stressHouse(seed), { site, sections } = assemble(recipe, paints(), heaps())
    for (const s of ['roof', ...Object.keys(recipe.parts)]) states[site.house.part(s)!.state] = (states[site.house.part(s)!.state] ?? 0) + 1
    for (const p of Object.values(recipe.parts)) kinds[p.kind] = (kinds[p.kind] ?? 0) + 1
    assert.ok(HEAPS.every((h) => pieces(site.heaps[h]).every((m) => m.elements.every(Number.isFinite))))
    try {
      wallsAreClosed(site)
      if (!recipe.tear) roofIsClosed(site, seeded(seed))
      chimneysStand(site)
      timbersTouch(site)
      tearIsClean(site, sections.get('roof')!)
      shuttersAreClear(site)
      openingsAreClear(site)
      if (seed % 20 === 0) shapesAreWhole(site)
      timberIsUnderTheRoof(site)
    } catch (e) { throw new Error(`seed ${seed}: ${(e as Error).message}`) }
  }
  assert.ok(kinds.window > 300 && kinds.door > 200 && kinds.chimney > 200, JSON.stringify(kinds))
  assert.ok(states.torn > 80 && states.broken > 100, JSON.stringify(states))
})
test('the same seed gives the same house, another seed another one', () => {
  for (let seed = 0; seed < 200; seed += 20) {
    assert.equal(print(build(stressHouse(seed))), print(build(stressHouse(seed))))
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
test('a section drawn again matches a house built in that state', () => {
  const states = { roof: 'whole', 'bench window': 'whole' }, { site, sections } = assemble(COTTAGE_RECIPE, paints(), heaps())
  const whole = assemble({ ...COTTAGE_RECIPE, states }, paints(), heaps())
  const look = (g: THREE.Object3D) => {
    const rows: string[] = []
    g.updateMatrixWorld(true)
    g.traverse((m) => {
      if (m instanceof THREE.Mesh) rows.push([m.count, m.instanceMatrix?.array, m.geometry.attributes.position.count, m.matrixWorld.elements].join())
    })
    return rows.join('|')
  }
  for (const kind of ['roof', 'window']) {
    const torn = look(sections.get(kind)!), mended = look(drawSection({ ...site, recipe: whole.site.recipe, house: whole.site.house }, kind))
    assert.equal(mended, look(whole.sections.get(kind)!))
    assert.notEqual(mended, torn)
    assert.equal(look(drawSection(site, kind)), torn)
  }
})
const BAD: [reason: RegExp, change: (r: any) => unknown][] = [
  [/does not say where/, (r) => { r.tear = undefined }],
  [/the tear has no place/, (r) => { r.tear.at = NaN }],
  [/too near an edge/, (r) => { r.tear.at = 9 }],
  [/too near an edge/, (r) => { r.tear.down = 3.4 }],
  [/at least 0.3 wide/, (r) => { r.tear.wide = 0 }],
  [/rafters are not inside/, (r) => { r.tear.rafters = [5] }],
  [/chimney stands in the tear/, (r) => { Object.assign(r.parts.chimney, { x: 1.9, z: 1.1 }) }],
  [/chimney and other are too close/, (r) => { r.parts.other = { ...r.parts.chimney } }],
  [/no colours/, (r) => { delete r.colours }],
  [/moss must be a list/, (r) => { delete r.colours.moss }],
  [/stones must be a list/, (r) => { r.colours.stones = [] }],
  [/plaster must be a colour/, (r) => { r.colours.plaster = 'nice' }],
  [/are on no wall/, (r) => { r.bricks['bricks by the post'].on = 'under' }],
  [/are over a door or window/, (r) => { r.bricks['bricks by the post'] = { on: 'front', at: 0.6, y: 1 } }],
  [/are off the front wall/, (r) => { r.bricks['bricks by the post'].y = 5 }],
  [/bricks must be a list/, (r) => { r.bricks = [] }],
  [/grows on no wall/, (r) => { r.climbers['door ivy two'] = { on: 'moon' } }],
  [/starts off the front/, (r) => { r.climbers['corner ivy'].from = NaN }],
  [/needs stems/, (r) => { r.climbers['corner ivy'].reach = '3' }],
  [/there is no quirk named/, (r) => { r.quirks = ['tuck 9'] }],
  [/two things are named mended tiles/, (r) => { r.parts['mended tiles'] = { kind: 'post', on: 'back', at: 1 } }],
  [/there is no rooof to have a seed/, (r) => { r.seeds.rooof = 1 }],
  [/hole of right window does not fit/, (r) => { r.parts['right window'].hole.width = 50 }],
  [/width must be a number/, (r) => { r.size.width = '6' }],
  [/no parts/, (r) => { delete r.parts }],
  [/door is empty/, (r) => { r.parts.door = null }],
  [/too near a corner/, (r) => { delete r.parts['pot window'].tight }],
]
test('a bad recipe is refused with the reason before anything is built', () => {
  for (const [reason, change] of BAD) {
    const recipe = structuredClone(COTTAGE_RECIPE)
    change(recipe)
    assert.match(houseProblems(recipe).join('; '), reason)
    assert.throws(() => build(recipe), reason)
  }
  assert.match(houseProblems(null as unknown as HouseRecipe).join(), /no recipe/)
  assert.deepEqual(houseProblems({ ...COTTAGE_RECIPE, bricks: undefined, climbers: undefined, seeds: {} }), [])
})

test('a designed house has every part in its own place, for 500 seeds', () => {
  const seen = new Set<string>()
  for (let seed = 1; seed <= 500; seed++) {
    const recipe = designHouse(seed), { size: { width }, parts } = recipe, all = Object.values(parts), of = (kind: string) => all.filter((p) => p.kind === kind)
    assert.deepEqual(houseProblems(recipe), [], `seed ${seed}`)
    assert.deepEqual(['door', 'lantern', 'chimney'].map((k) => of(k).length), [1, 1, 1])
    const door = parts.door as { on: string; at: number }, lantern = parts.lantern as { on: string; at: number }, chimney = parts.chimney as { x: number; z: number }
    assert.equal(door.on, 'front')
    assert.ok(lantern.on === 'front' && Math.abs(lantern.at - door.at) < 1.1, 'the lantern hangs by the door')
    assert.ok(chimney.z < 0 && Math.abs(chimney.x) > width / 2 - 1.3, 'the chimney stands behind the ridge at one end')
    assert.ok(!recipe.states && !recipe.tear && !recipe.bricks, 'nothing is broken')
    assert.deepEqual(designHouse(seed), recipe)
    seen.add(JSON.stringify([recipe.colours.plaster, all.length, Math.sign(door.at), Math.round(width * 2), Object.keys(recipe.climbers!).length]))
  }
  assert.ok(seen.size > 100, `${seen.size} clearly different houses`)
})
test('nothing grows over the lantern or the windows of a designed house', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { site, recipe } = (() => { const recipe = designHouse(seed); return { recipe, site: build(recipe) } })()
    const front = recipe.size.depth / 2, at = (kind: string, on: string) => Object.values(recipe.parts).filter((p) => p.kind === kind && 'on' in p && p.on === on) as { at: number }[]
    const lamp = at('lantern', 'front')[0].at
    for (const heap of ['leaves', 'roses', 'vine'] as const) for (const m of pieces(site.heaps[heap])) {
      const p = new THREE.Vector3().setFromMatrixPosition(m)
      if (p.z > front - 0.05) assert.ok(Math.hypot(p.x - lamp, p.y - 1.86) > 0.2, `seed ${seed}: ${heap} on the lantern`)
      for (const w of at('window', 'front')) if (heap === 'vine' && p.z > front - 0.05) assert.ok(Math.abs(p.x - w.at) > 0.55 || p.y < 0.95 || p.y > 1.95, `seed ${seed}: ${heap} on a window`)
    }
  }
})
