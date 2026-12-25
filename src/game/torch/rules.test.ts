import test from 'node:test'
import assert from 'node:assert/strict'
import { MOST, STICK_SECONDS, createTorch } from './rules.ts'

const NIGHT = 1, DAY = 0
const burn = (t: ReturnType<typeof createTorch>, seconds: number, night = NIGHT) => {
  const said = []
  for (let i = 0; i < seconds; i++) { const s = t.update(1, night); if (s) said.push(s) }
  return said
}
test('a torch needs a stick, and one stick burns for its time', () => {
  const t = createTorch()
  assert.equal(t.light(), false)
  t.add()
  assert.ok(t.light())
  assert.equal(t.sticks, 0)
  assert.deepEqual(burn(t, STICK_SECONDS - 1), [])
  assert.ok(t.lit)
  assert.deepEqual(burn(t, 1), ['out'])
  assert.equal(t.lit, false)
})
test('it takes the next stick by itself', () => {
  const t = createTorch({ sticks: 3 })
  t.light()
  assert.deepEqual(burn(t, STICK_SECONDS * 3 - 1), [])
  assert.deepEqual(burn(t, 1), ['out'])
})
test('the flame shrinks before it goes out, never to nothing', () => {
  const t = createTorch({ sticks: 1 })
  t.light()
  assert.equal(t.flame, 1)
  burn(t, STICK_SECONDS - 1)
  assert.ok(t.flame < 0.5 && t.flame > 0.2)
})
test('daylight puts it away without using the sticks left', () => {
  const t = createTorch({ sticks: 4 })
  t.light()
  assert.deepEqual(burn(t, 1, DAY), ['day'])
  assert.equal(t.sticks, 3)
})
test('closing the game never loses the stick that is burning', () => {
  const t = createTorch({ sticks: 2 })
  t.light()
  assert.equal(createTorch(JSON.parse(JSON.stringify(t))).sticks, 2)
})
test('bad saves and full pockets are safe', () => {
  for (const bad of [null, 'x', 4, { sticks: -3 }, { sticks: NaN }, { sticks: 'many' }]) assert.equal(createTorch(bad).sticks, 0)
  const t = createTorch({ sticks: 999 })
  assert.equal(t.sticks, MOST)
  assert.equal(t.add(), false)
})
