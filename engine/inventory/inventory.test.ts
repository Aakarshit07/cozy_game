import test from 'node:test'
import assert from 'node:assert/strict'
import { createInventory } from './index.ts'

test('adds, takes all or nothing, and lists', () => {
  const bag = createInventory()
  bag.add('egg', 3); bag.add('flour')
  assert.equal(bag.take('egg', 4), false)
  assert.equal(bag.count('egg'), 3)
  assert.equal(bag.take('egg', 3), true)
  assert.deepEqual(bag.list(), [['flour', 1]])
})
test('odd amounts never change anything', () => {
  const bag = createInventory({ egg: 2 })
  for (const n of [0, -1, 0.5, NaN, Infinity]) { bag.add('egg', n); assert.equal(bag.take('egg', n), false) }
  assert.equal(bag.count('egg'), 2)
  assert.equal(bag.count('constructor'), 0)
})
test('comes back from a save, and drops what is broken', () => {
  const bag = createInventory({ egg: 2 })
  assert.deepEqual(createInventory(JSON.parse(JSON.stringify(bag))).list(), [['egg', 2]])
  assert.deepEqual(createInventory({ a: -1, b: 'x', c: 1.5, d: null, unknown: 4 }).list(), [['unknown', 4]])
  for (const bad of [null, 4, 'x', [1, 2], undefined]) assert.deepEqual(createInventory(bad).list(), [])
})
