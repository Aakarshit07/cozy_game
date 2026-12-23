import test from 'node:test'
import assert from 'node:assert/strict'
import { HAIR, SCARF, across, coatOver, girthOf, kerchiefOver, restOver } from './layers.ts'
import type { Ring } from './layers.ts'

const jumper: Ring[] = [[1.19, 0.1, 0.09], [1.1, 0.165, 0.12], [0.62, 0.17, 0.15]]
const mantle: Ring[] = [[1.2, 0.13, 0.12], [1.05, 0.26, 0.21], [0.75, 0.33, 0.29]]
const dress: Ring[] = [[1.2, 0.1, 0.09], [0.85, 0.15, 0.13], [0.5, 0.29, 0.26]]
const cut: Ring[] = [[1.18, 0.12, 0.11], [0.85, 0.18, 0.16], [0.58, 0.2, 0.18]]
const heights = Array.from({ length: 40 }, (_, i) => 1.18 - i * 0.012)

test('hair and scarf rest outside everything worn, all the way down', () => {
  for (const under of [[jumper], [jumper, mantle], [dress]]) {
    const girth = girthOf([...under, kerchiefOver(girthOf(under))])
    for (const [rule, top] of [[HAIR.behind, 1.18], [HAIR.behindThick, 1.18], [SCARF.behind, 1.16], [SCARF.behindCape, 1.16]] as const) for (const y of heights.filter((h) => h <= top))
      for (const x of [0, 0.05, 0.1]) {
        const [rx, rz] = girth(y)
        assert.ok(restOver(girth, x, y, rule) > rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)), `${x} ${y}`)
      }
  }
})

test('hair never falls back in under the widest thing above it', () => {
  const girth = girthOf([jumper, kerchiefOver(girthOf([jumper, mantle]))])
  let last = 0
  for (const y of heights) { const z = restOver(girth, 0, y, HAIR.behind); assert.ok(z >= last - 1e-9); last = z }
})

test('a kerchief grows with what is under it', () => {
  const small = kerchiefOver(girthOf([jumper])), large = kerchiefOver(girthOf([jumper, mantle])), under = girthOf([jumper, mantle])
  assert.ok(large.at(-1)![2] > small.at(-1)![2])
  for (const [y, x, z] of large) { const [gx, gz] = under(y); assert.ok(x > gx && z > gz, `${y}`) }
})

test('a jacket is wider than the skirt it hangs over, and keeps its cut over nothing', () => {
  const girth = girthOf([dress]), over = coatOver(cut)(girth), bare = coatOver(cut)(girthOf([]))
  for (const [y, x, z] of over) if (y < 0.8) { const [gx, gz] = girth(y); assert.ok(x > gx && z > gz) }
  assert.deepEqual(bare.map((r) => r.slice(0, 3)), cut)
  assert.deepEqual(across(cut, 2), [0, 0])
})
