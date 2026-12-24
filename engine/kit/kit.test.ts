import test from 'node:test'
import assert from 'node:assert/strict'
import { courses, createKit, layers, place, roofOf, seeded, shingles, type Catalog, type Recipe } from './index.ts'

const catalog: Catalog = {
  limits: { width: [4, 10], depth: [3, 7], height: [2, 4], rise: [1, 4], eaves: [0, 1] },
  gap: 0.1, corner: 0.2,
  kinds: {
    gate: { on: 'wall', width: 1, from: 0, to: 2, hole: { width: 1.1, from: 0, to: 2 } },
    hatch: { on: 'wall', width: 0.8, spread: 1.6, from: 0.9, to: 1.8, hole: { width: 0.8, from: 0.9, to: 1.8 } },
    flap: { on: 'wall', width: 1, from: 0, to: 0.5 },
    vent: { on: 'roof', width: 0.5, depth: 0.5, sunk: 0.1, above: 0.4 },
  },
  states: { hatch: ['shut', 'stuck'], roof: ['whole', 'open'] },
}
const kit = createKit(catalog)
const barn = (): Recipe => ({
  seed: 3, size: { width: 6, depth: 4, height: 2.5, rise: 2, eaves: 0.5 },
  parts: {
    gate: { kind: 'gate', on: 'front', at: 0 }, hatch: { kind: 'hatch', on: 'front', at: 2 },
    vent: { kind: 'vent', on: 'roof', x: 1, z: -0.5 },
  },
})
const wrong = (change: (r: Recipe) => void) => { const r = barn(); change(r); return kit.problems(r).join() }

test('every house has walls, corners and a roof, and its parts are found by name', () => {
  const house = kit.plan(barn())
  assert.equal(house.parts.length, 12)
  const names = ['front wall', 'back wall', 'left wall', 'right wall', 'front left corner', 'back right corner', 'roof', 'gate', 'vent']
  for (const name of names) assert.equal(house.part(name)?.name, name)
  assert.equal(house.part('cellar'), undefined)
})
test('a part is whole until the recipe says otherwise', () => {
  const states = (r: Recipe) => ['roof', 'hatch', 'gate'].map((n) => kit.plan(r).part(n)!.state)
  assert.deepEqual(states(barn()), ['whole', 'shut', 'whole'])
  assert.deepEqual(states({ ...barn(), states: { roof: 'open', hatch: 'stuck' } }), ['open', 'stuck', 'whole'])
})
test('bad recipes are refused with the reason', () => {
  assert.match(wrong((r) => { r.size.width = 40 }), /width must be a number from 4 to 10, not 40/)
  assert.match(wrong((r) => { r.size.rise = NaN }), /rise must be/)
  assert.match(wrong((r) => { r.parts.gate = { kind: 'moat', on: 'front', at: 0 } }), /gate is an unknown kind of part: moat/)
  assert.match(wrong((r) => { r.parts.gate = { kind: 'toString', on: 'front', at: 0 } }), /unknown kind/)
  assert.match(wrong((r) => { r.parts.gate = { kind: 'gate', on: 'under' as 'front', at: 0 } }), /not a side/)
  assert.match(wrong((r) => { r.parts.vent = { kind: 'vent', on: 'front', at: 0 } }), /vent belongs on a roof/)
  assert.match(wrong((r) => { r.parts.roof = { kind: 'gate', on: 'left', at: 0 } }), /every house has/)
  assert.match(wrong((r) => { r.parts.hatch = { kind: 'hatch', on: 'front', at: 2.6 } }), /hatch is too near a corner of the front wall/)
  assert.match(wrong((r) => { r.parts.hatch = { kind: 'hatch', on: 'front', at: NaN } }), /no place/)
  assert.match(wrong((r) => { r.parts.hatch = { kind: 'hatch', on: 'front', at: 0.9 } }), /gate and hatch are too close on the front wall/)
  assert.match(wrong((r) => { r.parts.second = { kind: 'hatch', on: 'front', at: 1.0 }; delete r.parts.gate }), /too close/)
  assert.match(wrong((r) => { r.parts.vent = { kind: 'vent', on: 'roof', x: 3, z: 0 } }), /does not stand on the roof/)
  assert.match(wrong((r) => { r.states = { moat: 'dry' } }), /there is no moat to be dry/)
  assert.match(wrong((r) => { r.states = { roof: 'purple' } }), /roof cannot be purple, only whole or open/)
  assert.match(wrong((r) => { r.seeds = { roof: 1.5 } }), /seed of roof must be a whole number/)
  assert.match(wrong((r) => { r.seeds = { rooof: 1 } }), /there is no rooof to have a seed/)
  assert.match(wrong((r) => { r.size.width = '6' as unknown as number }), /width must be a number/)
  assert.match(wrong((r) => { r.parts.gate = null as unknown as Recipe['parts'][string] }), /gate is empty/)
  assert.match(wrong((r) => { r.parts = undefined as unknown as Recipe['parts'] }), /no parts/)
  assert.match(wrong((r) => { r.parts.gate = { kind: 'gate', on: 'front', at: 0, hole: { width: NaN } } }), /hole of gate has no size/)
  assert.match(wrong((r) => { r.parts.gate = { kind: 'gate', on: 'front', at: 0, hole: { width: 50 } } }), /hole of gate does not fit/)
  assert.match(wrong((r) => { r.parts.other = { kind: 'vent', on: 'roof', x: 1.2, z: -0.5 } }), /vent and other are too close on the roof/)
  assert.deepEqual(kit.problems({ ...barn(), seeds: { ivy: 1 } }, ['ivy']), [])
  assert.deepEqual(kit.problems(null as unknown as Recipe), ['there is no recipe'])
  assert.throws(() => kit.plan({ ...barn(), seed: NaN }), /kit: the seed of house/)
})
test('parts at different heights may share a place', () => {
  assert.equal(wrong((r) => { r.parts.flap = { kind: 'flap', on: 'front', at: 2 } }), '')
})
test('parts sit on their wall and face out of it', () => {
  const r = barn()
  r.parts = Object.fromEntries((['front', 'back', 'left', 'right'] as const).map((on) => [on, { kind: 'gate', on, at: 0.5 }]))
  const house = kit.plan(r), out = (name: string) => { const p = place(house.part(name)!, 0, 1); return [p.x, p.z].map((v) => +v.toFixed(6)) }
  assert.deepEqual([out('front'), out('back'), out('left'), out('right')], [[0.5, 3], [0.5, -3], [-4, 0.5], [4, 0.5]])
  assert.ok(house.inHole('left', { x: -3, y: 1, z: 0.9 }) && !house.inHole('left', { x: -3, y: 1, z: -0.9 }))
})
test('a part on the roof starts inside it and ends above the ridge', () => {
  const house = kit.plan(barn()), vent = house.part('vent')!
  assert.ok(vent.y < house.roof.heightAt(0.75) && vent.top > house.roof.ridge)
})
test('the roof plane agrees with its height', () => {
  const roof = roofOf(barn().size), { y, out } = roof.at(1.2)
  assert.ok(Math.abs(roof.heightAt(out) - y) < 1e-9)
})
test('each name has its own numbers, always the same', () => {
  const take = (seed: number, name: string) => { const r = kit.plan({ ...barn(), seed }).random(name); return [r(), r(), r()] }
  assert.deepEqual(take(3, 'roof'), take(3, 'roof'))
  assert.notDeepEqual(take(3, 'roof'), take(4, 'roof'))
  assert.notDeepEqual(take(3, 'roof'), take(3, 'gate'))
  assert.deepEqual(kit.plan({ ...barn(), seeds: { roof: 9 } }).random('roof')(), seeded(9)())
})
test('courses leave no gaps for 200 seeds', () => {
  for (let seed = 0; seed < 200; seed++) {
    let y = 0, end = 5, row = -1
    for (const s of courses(seeded(seed), 5, 0, 2, [0.2, 0.1], [0.3, 0.4])) {
      if (s.row !== row) { assert.ok(end >= 5); assert.ok(Math.abs(s.y - y) < 1e-9); y = s.y + s.h; row = s.row; end = 0 }
      assert.ok(Math.abs(s.u - s.w / 2 - end) < 1e-9)
      end = s.u + s.w / 2
    }
    assert.ok(end >= 5 && y >= 2)
    assert.ok([...layers(seeded(seed), 0.5, 2, [0.2, 0.1])].at(-1)!.y < 2)
  }
})
test('shingles fill the slope whatever its size', () => {
  for (const [width, length] of [[5, 3], [7.13, 4.02], [9.9, 5.55]]) {
    const all = [...shingles(width, length, 0.26, 0.25, 0.2)], { w, h } = all[0]
    assert.ok(Math.abs(all.length * w * h - width * length) < 1e-6)
    assert.ok(Math.abs(w - 0.26) < 0.01 && Math.abs(h - 0.25) < 0.02)
  }
})
