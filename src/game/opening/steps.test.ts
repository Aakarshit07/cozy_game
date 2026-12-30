import test from 'node:test'
import assert from 'node:assert/strict'
import { LEFTOVER, STEPS, TWIGS, createSteps, savedAt } from './steps.ts'

test('a newcomer goes through every step in order', () => {
  const s = createSteps(undefined, true), seen = [s.step]
  while (!s.done) {
    if (s.step === 'wood') for (let i = 0; i < LEFTOVER; i++) s.gather('wood')
    else if (s.step === 'sticks') for (let i = 0; i < TWIGS; i++) s.gather('sticks')
    else assert.ok(s.finish(s.step) || s.gather(s.step))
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
  assert.equal(s.gather('wood'), false)
  assert.ok(s.finish('asleep'))
  assert.equal(s.finish('asleep'), false)
  assert.equal(s.step, 'cold')
})
test('every step comes back after closing the game', () => {
  for (const { id } of STEPS) {
    const s = createSteps(JSON.parse(JSON.stringify(createSteps({ step: id, order: 3 }, true))), false)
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
  s.gather('wood')
  assert.match(s.goal, /1 of 3$/)
  assert.equal(s.warm, false)
  s.gather('wood')
  s.gather('wood')
  assert.equal(s.step, 'home')
  s.finish('home')
  assert.equal(s.warm, true)
})
test('sticks do not count as wood, and wood does not count as sticks', () => {
  const s = createSteps({ step: 'wood' }, false)
  assert.equal(s.gather('sticks'), false)
  assert.equal(s.got, 0)
  const t = createSteps({ step: 'sticks' }, false)
  assert.equal(t.gather('wood'), false)
  for (let i = 0; i < TWIGS; i++) t.gather('sticks')
  assert.equal(t.step, 'torch')
  assert.equal(t.got, 0)
})
test('every step tells the player one thing to do, except asleep, the Hearth and done', () => {
  for (const s of STEPS) assert.equal(s.goal === '', ['asleep', 'hearth', 'done'].includes(s.id))
})

test('a save from 5.10, made after the fire, goes on from the shutter', () => {
  assert.equal(createSteps({ step: 'photo' }, false).step, 'shutter')
  assert.equal(createSteps({ step: 'photo', order: 3 }, false).step, 'photo')
})
test('a save from 5.11 does not skip the workbench', () => {
  assert.equal(createSteps({ step: 'second', order: 2 }, false).step, 'pot')
  assert.equal(createSteps({ step: 'pot', order: 2 }, false).step, 'pot')
  assert.equal(createSteps({ step: 'photo', order: 2 }, false).step, 'clear')
  assert.equal(createSteps({ step: 'hearth', order: 2 }, false).step, 'hearth')
  assert.equal(createSteps({ step: 'done', order: 2 }, false).step, 'done')
})
test('pieces already found are kept after a reload, and the count can still be finished', () => {
  const steps = createSteps({ step: 'page' }, false)
  steps.gather('page')
  const again = createSteps(JSON.parse(JSON.stringify(steps)), false)
  assert.equal(again.got, 1)
  while (again.step === 'page') again.gather('page')
  assert.equal(again.step, 'pillow')
  assert.equal(again.got, 0)
  for (const got of [-3, 99, 1.5, 'two', null]) {
    const odd = createSteps({ step: 'first', got }, false)
    assert.ok(odd.got >= 0 && odd.got < 3)
  }
})
test('a story moved on to a later step opens there', () => {
  const steps = createSteps(savedAt('page'), false)
  assert.deepEqual([steps.step, steps.got, steps.past('hearth')], ['page', 0, true])
})
