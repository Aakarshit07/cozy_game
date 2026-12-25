import test from 'node:test'
import assert from 'node:assert/strict'
import { LEFTOVER, STEPS, createSteps } from './steps.ts'

test('a newcomer goes through every step in order', () => {
  const s = createSteps(undefined, true), seen = [s.step]
  while (!s.done) {
    if (s.step === 'wood') for (let i = 0; i < LEFTOVER; i++) s.gather()
    else assert.ok(s.finish(s.step))
    seen.push(s.step)
  }
  assert.deepEqual(seen, STEPS.map((x) => x.id))
  assert.equal(s.finish('done'), false)
})
test('someone with an older story never sees the opening', () => {
  assert.equal(createSteps(undefined, false).step, 'done')
  assert.equal(createSteps({ step: 'nonsense' }, false).step, 'done')
})
test('a step cannot finish early or twice', () => {
  const s = createSteps(undefined, true)
  assert.equal(s.finish('photo'), false)
  assert.equal(s.gather(), false)
  assert.ok(s.finish('asleep'))
  assert.equal(s.finish('asleep'), false)
  assert.equal(s.step, 'cold')
})
test('every step comes back after closing the game', () => {
  for (const { id } of STEPS) {
    const s = createSteps(JSON.parse(JSON.stringify(createSteps({ step: id }, true))), false)
    assert.equal(s.step, id)
    assert.equal(s.got, id === 'home' ? LEFTOVER : 0)
  }
})
test('bad saves start safely', () => {
  for (const bad of [null, 3, 'x', [], { step: 9 }, { step: '__proto__' }]) assert.equal(createSteps(bad, true).step, 'asleep')
})
test('the wood goal counts, and the house is warm only after the fire', () => {
  const s = createSteps({ step: 'wood' }, false)
  assert.match(s.goal, /0 of 3$/)
  s.gather()
  assert.match(s.goal, /1 of 3$/)
  assert.equal(s.warm, false)
  s.gather()
  s.gather()
  assert.equal(s.step, 'home')
  s.finish('home')
  assert.equal(s.warm, true)
})
