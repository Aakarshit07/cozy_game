import test from 'node:test'
import assert from 'node:assert/strict'
import { createSave, memoryStore } from './index.ts'

test('a section comes back on the next visit', () => {
  const store = memoryStore(), a = createSave({ key: 'g', version: 1, store })
  assert.equal(a.section('farm', () => ({ carrots: 3 })), undefined)
  assert.equal(a.flush(), true)
  assert.deepEqual(createSave({ key: 'g', version: 1, store }).section('farm', () => 0), { carrots: 3 })
})
test('sections nobody registered this time are kept', () => {
  const store = memoryStore(), a = createSave({ key: 'g', version: 1, store })
  a.section('old', () => 1); a.flush()
  const b = createSave({ key: 'g', version: 1, store }); b.section('new', () => 2); b.flush()
  assert.equal(createSave({ key: 'g', version: 1, store }).section('old', () => 0), 1)
})
test('older saves migrate, newer and broken ones start fresh', () => {
  const store = memoryStore()
  store.setItem('g', JSON.stringify({ version: 1, sections: { n: 1 } }))
  assert.equal(createSave({ key: 'g', version: 2, store, migrate: (s) => ({ n: (s.n as number) + 1 }) }).section('n', () => 0), 2)
  assert.equal(createSave({ key: 'g', version: 0, store }).section('n', () => 0), undefined)
  for (const bad of ['{', 'null', '4', '{"version":1,"sections":null}']) { store.setItem('g', bad); assert.equal(createSave({ key: 'g', version: 1, store }).section('n', () => 0), undefined) }
})
test('a full or blocked store reports false instead of throwing', () => {
  const s = createSave({ key: 'g', version: 1, store: { getItem: () => null, setItem() { throw new Error('full') } } })
  assert.equal(s.flush(), false)
})
test('starting over keeps only what is named, and later flushes cannot bring the rest back', () => {
  const store = memoryStore(), a = createSave({ key: 'g', version: 1, store })
  a.section('farm', () => 1); a.section('clothes', () => 2); a.flush()
  assert.equal(a.found, true)
  assert.equal(a.startOver(['clothes']), true)
  a.flush()
  const b = createSave({ key: 'g', version: 1, store })
  assert.deepEqual([b.section('farm', () => 0), b.section('clothes', () => 0)], [undefined, 2])
})
test('a save this version cannot read is never overwritten', () => {
  const store = memoryStore(), newer = JSON.stringify({ version: 2, sections: { farm: 9 } })
  store.setItem('g', newer)
  const a = createSave({ key: 'g', version: 1, store })
  a.section('farm', () => 1)
  assert.deepEqual([a.locked, a.flush(), store.getItem('g')], [true, false, newer])
  for (const migrate of [undefined, () => { throw new Error('bug') }]) {
    const b = createSave({ key: 'g', version: 3, store, migrate })
    assert.deepEqual([b.locked, b.flush(), store.getItem('g')], [true, false, newer])
  }
  assert.equal(a.startOver(), true)
  assert.equal(createSave({ key: 'g', version: 1, store }).locked, false)
})
test('moving on keeps the rest, replaces what is given, and later flushes cannot undo it', () => {
  const store = memoryStore(), a = createSave({ key: 'g', version: 1, store })
  a.section('farm', () => 1); a.section('story', () => 'early')
  assert.equal(a.moveOn({ story: 'late' }), true)
  a.flush()
  const b = createSave({ key: 'g', version: 1, store })
  assert.deepEqual([b.section('farm', () => 0), b.section('story', () => 0)], [1, 'late'])
  store.setItem('g', JSON.stringify({ version: 2, sections: {} }))
  assert.equal(createSave({ key: 'g', version: 1, store }).moveOn({ story: 'late' }), false)
})
