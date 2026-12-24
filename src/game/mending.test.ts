import test from 'node:test'
import assert from 'node:assert/strict'
import { createMending } from './mending.ts'

const JOBS = [{ id: 'shutter', logs: 2 }, { id: 'fence', logs: 4 }, { id: 'roof', logs: 6 }], TRUNKS = [{ logs: 3 }, { logs: 3 }, { logs: 3 }, { logs: 3 }]
const cutAll = (m: ReturnType<typeof createMending>) => TRUNKS.forEach((_, i) => { while (m.cut(i)); })

test('every order of repairs can be finished', () => {
  for (const order of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
    const m = createMending(JOBS, TRUNKS)
    cutAll(m)
    for (const i of order) assert.ok(m.mend(JOBS[i].id))
    assert.equal(m.wood, 0)
    assert.equal(m.next, undefined)
  }
})
test('a repair needs its logs and is done only once', () => {
  const m = createMending(JOBS, TRUNKS)
  assert.ok(!m.mend('shutter'))
  m.cut(0); m.cut(0)
  assert.ok(m.mend('shutter'))
  assert.ok(!m.mend('shutter'))
  assert.equal(m.wood, 0)
})
test('saving and loading keeps logs and repairs', () => {
  const m = createMending(JOBS, TRUNKS)
  m.cut(0); m.cut(0); m.cut(0); m.mend('shutter')
  const again = createMending(JOBS, TRUNKS, JSON.parse(JSON.stringify(m)))
  assert.equal(again.wood, 1)
  assert.equal(again.left(0), 0)
  assert.ok(again.done('shutter'))
})
test('a damaged save never leaves the player short of wood', () => {
  for (const bad of [null, 3, 'x', { cut: 'no', done: 'roof' }, { cut: [99, -4, NaN, 'a'], done: ['roof', 'moon'] }, { done: ['shutter', 'fence', 'roof'] }]) {
    const m = createMending(JOBS, TRUNKS, bad)
    assert.ok(m.wood >= 0)
    cutAll(m)
    for (const j of JOBS) if (!m.done(j.id)) assert.ok(m.mend(j.id))
    assert.equal(m.next, undefined)
  }
})
