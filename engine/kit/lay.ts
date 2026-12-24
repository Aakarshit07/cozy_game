export type Random = () => number
export type Spread = [least: number, more: number]
export type Shingle = { row: number; home: number; x: number; down: number; w: number; h: number }

export function seeded(seed: number): Random {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function seedFor(seed: number, name: string) {
  let h = seed ^ 0x811c9dc5
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193)
  return h | 0
}

export function* layers(r: Random, from: number, to: number, tall: Spread) {
  for (let y = from, row = 0; y < to; row++) {
    const h = tall[0] + r() * tall[1]
    yield { y, h, row }
    y += h
  }
}

export function* courses(r: Random, length: number, from: number, to: number, tall: Spread, wide: Spread, start = 0) {
  for (const layer of layers(r, from, to, tall)) for (let u = start; u < length;) {
    const w = wide[0] + r() * wide[1]
    yield { ...layer, u: u + w / 2, w }
    u += w
  }
}

export function* shingles(width: number, length: number, wide: number, tall: number, stagger: number): Generator<Shingle> {
  const columns = Math.round(width / wide), rows = Math.round(length / tall), w = width / columns, h = length / rows
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const home = -width / 2 + w * (column + 0.5)
    yield { row, home, x: home + w * (row % 2 ? stagger : -stagger), down: h * (row + 0.5), w, h }
  }
}
