import test from 'node:test'
import assert from 'node:assert/strict'
import { Ripples, RING_LIFE, bakeLake, basin, blobShore, float, keepAshore, outlineShore } from './index.ts'

const near = (a: number, b: number, by: number, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`)
const round = (r: number) => (x: number, z: number) => basin(Math.hypot(x, z) - r, { level: 2, deep: 1.5, bank: 1, slope: 0.4 })

test('a round lake bakes to the right distances and depths', () => {
  const lake = bakeLake({ ground: round(5), level: 2, x: 0, z: 0, half: 9, size: 96 })
  for (const [x, z] of [[0, 2], [3, 0], [4.8, 0], [0, -5.3], [5, 5]]) {
    near(lake.shoreDistance(x, z), Math.hypot(x, z) - 5, 0.05, `shore at ${x},${z}`)
    near(lake.depth(x, z), 2 - round(5)(x, z), 0.05, `depth at ${x},${z}`)
  }
})
test('distance stops at reach, and points outside the square read as land', () => {
  const lake = bakeLake({ ground: round(5), level: 2, x: 0, z: 0, half: 9, size: 64, reach: 2 })
  near(lake.shoreDistance(0, 0), -2, 1e-6)
  assert.ok(lake.shoreDistance(500, -500) > 0)
  assert.ok(lake.depth(500, -500) < 0)
})
test('dry ground bakes to no water at all', () => {
  const lake = bakeLake({ ground: () => 9, level: 2, x: 0, z: 0, half: 4, size: 16 })
  for (let k = 0; k < lake.data.length; k += 2) assert.ok(lake.data[k] > 0 && lake.data[k + 1] < 0)
})
test('an L-shaped outline knows its inside, its notch and its edges', () => {
  const shore = outlineShore([[0, 0], [8, 0], [8, 4], [4, 4], [4, 8], [0, 8]].map(([x, z]) => ({ x, z })))
  near(shore(2, 2), -2, 1e-9)
  near(shore(6, 6), 2, 1e-9)
  near(shore(-3, 4), 3, 1e-9)
})
test('pools melt together: the join is wetter than either pool alone', () => {
  const pools = [{ x: -3, z: 0, r: 3 }, { x: 3, z: 0, r: 3 }]
  near(blobShore(pools, 0.001)(0, 0), 0, 1e-3)
  assert.ok(blobShore(pools, 3)(0, 0) < -0.5)
  near(blobShore(pools, 3)(-9, 0), 3, 1e-9, 'far side unchanged')
})
test('the basin meets the water exactly at the shore', () => {
  const o = { level: -0.75, deep: 1.4, bank: 0.8, slope: 0.4 }
  assert.equal(basin(0, o), -0.75)
  near(basin(-50, o), -2.15, 1e-6)
  near(basin(50, o), 0.05, 1e-6)
  near(basin(0.01, o) - basin(-0.01, o), 0.008, 1e-4, 'slope')
})
test('keepAshore moves you out the short way, even from the very middle', () => {
  const shore = blobShore([{ x: 0, z: 0, r: 5 }, { x: 6, z: 1, r: 3 }], 2)
  for (const p of [{ x: 4, z: -2 }, { x: 0, z: 0 }, { x: 7, z: 2 }, { x: 2, z: 1 }]) {
    keepAshore(p, shore, 0.2)
    assert.ok(shore(p.x, p.z) > 0.15, JSON.stringify(p))
  }
  assert.deepEqual(keepAshore({ x: 20, z: 0 }, shore, 0.2), { x: 20, z: 0 })
})
test('rings fade, are reused, and a faint one never displaces a strong one', () => {
  const r = new Ripples(2)
  r.add(1, 1, 1); r.update(2); r.add(2, 2, 1)
  r.add(3, 3, 0.8) // replaces the older, half-faded ring
  assert.deepEqual([r.data[0], r.data[4]], [3, 2])
  r.add(4, 4, 0.1)
  assert.deepEqual([r.data[0], r.data[4]], [3, 2])
  r.update(RING_LIFE)
  assert.equal(r.active, 0)
})
test('floating is gentle, smooth and the same every time', () => {
  for (let t = 0; t < 60; t += 0.1) {
    const a = float(3, -4, t), b = float(3, -4, t + 0.016)
    for (const k of ['y', 'leanX', 'leanZ'] as const) { assert.ok(Math.abs(a[k]) <= 1); near(a[k], b[k], 0.02) }
  }
  assert.deepEqual(float(1, 2, 3), float(1, 2, 3))
})
