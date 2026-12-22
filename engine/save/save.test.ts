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
