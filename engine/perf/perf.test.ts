import test from 'node:test'
import assert from 'node:assert/strict'
import { createBudget, createGovernor, createGrid, createPool, eachTile } from './index.ts'

/** Runs a governor on frames of `dt` for `seconds`. Returns how often it changed level. */
const play = (g: ReturnType<typeof createGovernor>, dt: number, seconds: number) => {
  let changes = 0
  for (let t = 0; t < seconds; t += dt) if (g.tick(dt)) changes++
  return changes
}

test('a fast computer keeps the best level', () => {
  const g = createGovernor({ levels: 4 })
  assert.equal(play(g, 1 / 60, 120), 0)
  assert.equal(g.level, 0)
})
test('a slow computer goes down step by step and stops at the last level', () => {
  const g = createGovernor({ levels: 4 }), at = [1 / 8, 1 / 12, 1 / 16, 1 / 20]
  let changes = 0
  for (let t = 0; t < 200; t += at[g.level]) if (g.tick(at[g.level])) changes++
  assert.equal(g.level, 3)
  assert.equal(changes, 3)
})
test('a screen held at 30 frames a second keeps its looks', () => {
  const g = createGovernor({ levels: 4 })
  play(g, 1 / 30, 60)
  assert.equal(g.level, 0)
  assert.equal(play(g, 1 / 30, 600), 0)
  play(g, 1 / 10, 10) // but real trouble still counts
  assert.ok(g.level > 0)
})
test('hiccups, hidden tabs and nonsense do not count', () => {
  const g = createGovernor({ levels: 3 })
  for (let i = 0; i < 40; i++) { play(g, 1 / 60, 1); g.tick(2 + i) }
  for (const bad of [0, -1, NaN]) assert.equal(g.tick(bad), false)
  assert.equal(g.level, 0)
})
test('very slow frames in a row do count', () => {
  const g = createGovernor({ levels: 3 })
  play(g, 0.5, 20)
  assert.ok(g.level > 0)
})
test('it climbs back when things are fast again', () => {
  const g = createGovernor({ levels: 3 })
  while (g.level < 2) g.tick(1 / (15 + g.level * 8))
  play(g, 1 / 60, 60)
  assert.equal(g.level, 0)
})
test('a middling speed changes nothing in either direction', () => {
  const g = createGovernor({ levels: 3, start: 1 })
  assert.equal(play(g, 1 / 45, 300), 0)
})
test('it does not flicker between a level that is too slow and one that is fast', () => {
  const g = createGovernor({ levels: 2 })
  let changes = 0
  for (let t = 0; t < 1200;) { const dt = g.level === 0 ? 1 / 20 : 1 / 60; t += dt; if (g.tick(dt)) changes++ }
  assert.ok(changes <= 13, `${changes} changes in twenty minutes`)
})
test('the player\'s choice is a ceiling', () => {
  const g = createGovernor({ levels: 4 })
  g.choose(2)
  play(g, 1 / 60, 300)
  assert.equal(g.level, 2)
  g.choose(0)
  assert.equal(g.level, 0)
  g.choose(99)
  assert.equal(g.level, 3)
})
test('the grid finds everything near, and only nearby cells', () => {
  const g = createGrid<number>(4), at: [number, number][] = []
  for (let i = 0; i < 500; i++) { const p: [number, number] = [(i * 37 % 101) - 50, (i * 53 % 97) - 48]; at.push(p); g.add(...p, i) }
  const got = new Set(g.near(-3, 5, 6))
  at.forEach(([x, z], i) => {
    if (Math.abs(x + 3) <= 6 && Math.abs(z - 5) <= 6) assert.ok(got.has(i))
    if (Math.abs(x + 3) > 10 || Math.abs(z - 5) > 10) assert.ok(!got.has(i))
  })
  const out = [1, 2, 3]
  assert.equal(g.near(900, 900, 5, out), out)
  assert.equal(out.length, 0)
  assert.equal(g.cells().reduce((n, c) => n + c.items.length, 0), 500)
})
test('the pool never grows, and gives back what is finished', () => {
  let made = 0
  const p = createPool(3, () => ({ n: 0, id: made++ }))
  for (let i = 0; i < 5; i++) { const x = p.take(); if (x) x.n = i }
  assert.equal(p.count, 3)
  p.each((x) => x.n !== 0)
  assert.deepEqual(p.items.slice(0, p.count).map((x) => x.n).sort(), [1, 2])
  p.take()!.n = 9
  assert.equal(new Set(p.items.map((x) => x.id)).size, 3)
  p.each(() => false)
  assert.equal(p.count, 0)
  assert.equal(made, 3)
})
test('the budget spreads work and always moves forward', () => {
  let clock = 0, done = 0
  const b = createBudget(() => clock)
  b.add(...Array.from({ length: 10 }, () => () => { clock += 3; done++ }))
  assert.equal(b.run(5), false)
  assert.equal(done, 2)
  assert.equal(b.run(0), false)
  assert.equal(done, 3)
  while (!b.run(5));
  assert.equal(done, 10)
  assert.equal(b.waiting, 0)
  assert.equal(b.run(5), true)
})
test('tiles cover the whole circle and stay fixed to the world', () => {
  const seen = new Set<string>()
  eachTile(3.3, -7.1, 12, 1.5, (x, z) => seen.add(x + ',' + z))
  for (let a = 0; a < 6.28; a += 0.05) for (let d = 0; d < 12; d += 0.4) {
    const x = 3.3 + Math.cos(a) * d, z = -7.1 + Math.sin(a) * d
    assert.ok(seen.has((Math.floor(x / 1.5) + 0.5) * 1.5 + ',' + (Math.floor(z / 1.5) + 0.5) * 1.5))
  }
  let shared = 0
  eachTile(3.9, -7.1, 12, 1.5, (x, z) => { if (seen.has(x + ',' + z)) shared++ })
  assert.ok(shared > seen.size * 0.85)
})
