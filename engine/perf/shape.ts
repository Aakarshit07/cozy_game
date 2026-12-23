const EMPTY = 1e-10

export type Shape = { position: ArrayLike<number>; normal?: ArrayLike<number> | null; index?: ArrayLike<number> | null; start?: number; count?: number }
export type ShapeReport = { triangles: number; empty: number; broken: number; unlit: number; insideOut: number; area: number }

export function inspectShape(s: Shape): ShapeReport {
  const { position: p, normal: n, index } = s, start = s.start ?? 0, end = start + (s.count ?? (index ? index.length : p.length / 3))
  const report: ShapeReport = { triangles: 0, empty: 0, broken: 0, unlit: 0, insideOut: 0, area: 0 }
  const places = new Map<string, number>(), parent: number[] = [], seen = new Set<number>(), faces: { piece: number; facing: number }[] = []
  const root = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const finite = (v: number) => Number.isFinite(p[v * 3]) && Number.isFinite(p[v * 3 + 1]) && Number.isFinite(p[v * 3 + 2])
  const place = (v: number) => {
    const key = `${Math.round(p[v * 3] * 1e4)},${Math.round(p[v * 3 + 1] * 1e4)},${Math.round(p[v * 3 + 2] * 1e4)}`
    let at = places.get(key)
    if (at === undefined) { at = parent.length; places.set(key, at); parent.push(at) }
    return at
  }
  for (let i = start; i + 2 < end; i += 3) {
    const [a, b, c] = index ? [index[i], index[i + 1], index[i + 2]] : [i, i + 1, i + 2]
    report.triangles++
    if (n) for (const v of [a, b, c]) if (!seen.has(v)) {
      seen.add(v)
      const long = Math.hypot(n[v * 3], n[v * 3 + 1], n[v * 3 + 2])
      if (!(long > 0.5 && long < 1.5)) report.unlit++
    }
    if (!finite(a) || !finite(b) || !finite(c)) { report.broken++; continue }
    const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2]
    const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, twice = Math.hypot(x, y, z)
    if (twice < EMPTY) { report.empty++; continue }
    report.area += twice / 2
    if (!n) continue
    const [i0, i1, i2] = [place(a), place(b), place(c)]
    parent[root(i1)] = root(i0)
    parent[root(i2)] = root(i0)
    let facing = 0
    for (const v of [a, b, c]) facing += x * n[v * 3] + y * n[v * 3 + 1] + z * n[v * 3 + 2]
    faces.push({ piece: i0, facing })
  }
  const pieces = new Map<number, { away: number; all: number }>()
  for (const f of faces) {
    const key = root(f.piece), piece = pieces.get(key) ?? pieces.set(key, { away: 0, all: 0 }).get(key)!
    piece.all++
    if (f.facing < 0) piece.away++
  }
  for (const { away, all } of pieces.values()) if (away * 2 > all) report.insideOut += all
  return report
}

export function solidCorners(p: ArrayLike<number>, index: ArrayLike<number>): number[] {
  const kept: number[] = []
  for (let i = 0; i + 2 < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) >= EMPTY) kept.push(index[i], index[i + 1], index[i + 2])
  }
  return kept
}
