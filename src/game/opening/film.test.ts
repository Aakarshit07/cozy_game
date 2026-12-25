import test from 'node:test'
import assert from 'node:assert/strict'
import { NEIGHBOURS, toYard } from '../../world/places.ts'
import { FILMS } from './film.ts'

const CLEAR = 5.5
test('no film looks from inside or through a neighbour house', () => {
  for (const [name, film] of Object.entries(FILMS)) for (let k = 0; k <= 1; k += 0.05) {
    const { eye, aim } = film(k)
    for (const n of NEIGHBOURS.map((n) => toYard(n.x, n.z))) for (let t = 0; t <= 1; t += 0.05) {
      const away = Math.hypot(eye[0] + (aim[0] - eye[0]) * t - n.x, eye[2] + (aim[2] - eye[2]) * t - n.z)
      assert.ok(away > CLEAR, `${name} at ${k.toFixed(2)} passes ${away.toFixed(1)} m from a house`)
    }
  }
})
