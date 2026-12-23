import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectShape, solidCorners } from './index.ts'

const square = (z: number, up = 1) => ({ position: [0, 0, z, 1, 0, z, 1, 1, z, 0, 1, z], normal: [0, 0, up, 0, 0, up, 0, 0, up, 0, 0, up], index: [0, 1, 2, 0, 2, 3] })
const join = (...all: ReturnType<typeof square>[]) => ({ position: all.flatMap((s) => s.position), normal: all.flatMap((s) => s.normal), index: all.flatMap((s, k) => s.index.map((i) => i + k * 4)) })

test('a sound shape has no faults, with or without an index', () => {
  const s = square(0), flat = (a: number[]) => s.index.flatMap((i) => a.slice(i * 3, i * 3 + 3))
  for (const shape of [s, { position: flat(s.position), normal: flat(s.normal) }]) assert.deepEqual(inspectShape(shape), { triangles: 2, empty: 0, broken: 0, unlit: 0, insideOut: 0, area: 1 })
})
test('triangles without a surface are counted', () => {
  assert.equal(inspectShape({ ...square(0), index: [0, 1, 2, 0, 0, 3, 1, 1, 1] }).empty, 2)
})
test('one flipped piece is found among sound ones', () => {
  assert.equal(inspectShape(join(square(0), square(1), square(2, -1), square(3))).insideOut, 2)
})
test('soft lighting on part of a piece is not a fault', () => {
  const s = square(0), wide = { position: [...s.position, 2, 0, 0, 2, 1, 0], normal: [...s.normal, 0, 0, -9, 0, 0, -9].map((v) => (v === -9 ? -1 : v)), index: [...s.index, 1, 4, 5, 1, 5, 2] }
  assert.equal(inspectShape(wide).insideOut, 0)
})
test('missing numbers and missing light directions are counted', () => {
  const s = square(0)
  assert.equal(inspectShape({ ...s, position: [NaN, ...s.position.slice(1)] }).broken, 2)
  assert.equal(inspectShape({ ...s, normal: [0, 0, 0, ...s.normal.slice(3)] }).unlit, 1)
})
test('only the asked range is read', () => {
  assert.equal(inspectShape({ ...join(square(0), square(1, -1)), start: 0, count: 6 }).insideOut, 0)
})
test('empty triangles are dropped and the rest keep their order', () => {
  assert.deepEqual(solidCorners(square(0).position, [0, 0, 1, 0, 1, 2, 3, 3, 3, 0, 2, 3]), [0, 1, 2, 0, 2, 3])
})
