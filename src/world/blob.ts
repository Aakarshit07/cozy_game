import * as THREE from 'three'

type Point = [number, number, number]
export type Lump = {
  from: Point
  to?: Point
  size: number | Point
  end?: number
  tilt?: number
  turn?: number
  melt?: number
  color: string
  under?: string
}

function field(l: Lump) {
  const melt = l.melt ?? 0.05, turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(l.tilt ?? 0, l.turn ?? 0, 0, 'YXZ')).invert(), e = turn.elements
  const [x, y, z] = l.from
  if (Array.isArray(l.size)) {
    const [a, b, c] = l.size
    return { melt, at(px: number, py: number, pz: number) {
      const dx = px - x, dy = py - y, dz = pz - z
      const u = (e[0] * dx + e[4] * dy + e[8] * dz) / a, v = (e[1] * dx + e[5] * dy + e[9] * dz) / b, w = (e[2] * dx + e[6] * dy + e[10] * dz) / c
      const k = Math.hypot(u, v, w), g = Math.hypot(u / a, v / b, w / c)
      return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g
    } }
  }
  const r = l.size, r2 = l.end ?? r, to = l.to ?? l.from, bx = to[0] - x, by = to[1] - y, bz = to[2] - z, long = bx * bx + by * by + bz * bz || 1
  return { melt, at(px: number, py: number, pz: number) {
    const dx = px - x, dy = py - y, dz = pz - z, h = Math.min(1, Math.max(0, (dx * bx + dy * by + dz * bz) / long))
    return Math.hypot(dx - bx * h, dy - by * h, dz - bz * h) - (r + (r2 - r) * h)
  } }
}

export function blob(lumps: Lump[], cell: number) {
  const parts = lumps.map(field), tops = lumps.map((l) => new THREE.Color(l.color)), lows = lumps.map((l) => new THREE.Color(l.under ?? l.color))
  const at = (x: number, y: number, z: number) => {
    let d = parts[0].at(x, y, z)
    for (let i = 1; i < parts.length; i++) {
      const o = parts[i].at(x, y, z), k = parts[i].melt, h = Math.max(k - Math.abs(d - o), 0) / k
      d = Math.min(d, o) - (h * h * k) / 4
    }
    return d
  }
  const box = new THREE.Box3(), one = new THREE.Vector3()
  for (const l of lumps) for (const p of [l.from, l.to ?? l.from]) for (const s of [-1, 1]) box.expandByPoint(one.set(...p).addScalar(s * (Array.isArray(l.size) ? Math.max(...l.size) : Math.max(l.size, l.end ?? 0))))
  box.expandByScalar(cell * 2.5)
  const size = box.getSize(new THREE.Vector3()), nx = Math.ceil(size.x / cell) + 1, ny = Math.ceil(size.y / cell) + 1, nz = Math.ceil(size.z / cell) + 1, o = box.min
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k), values = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) values[id(i, j, k)] = at(o.x + i * cell, o.y + j * cell, o.z + k * cell)
  const slope = (p: THREE.Vector3, out: THREE.Vector3) => {
    const e = cell * 0.25
    return out.set(at(p.x + e, p.y, p.z) - at(p.x - e, p.y, p.z), at(p.x, p.y + e, p.z) - at(p.x, p.y - e, p.z), at(p.x, p.y, p.z + e) - at(p.x, p.y, p.z - e)).normalize()
  }
  const corner = new Int32Array(values.length).fill(-1), position: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = []
  const v = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), mix = new THREE.Color()
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let inside = 0
    for (let q = 0; q < 8; q++) if (values[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))] < 0) inside++
    if (!inside || inside === 8) continue
    v.set(o.x + (i + 0.5) * cell, o.y + (j + 0.5) * cell, o.z + (k + 0.5) * cell)
    for (let s = 0; s < 4; s++) v.addScaledVector(slope(v, n), -at(v.x, v.y, v.z) * 0.9)
    slope(v, n)
    corner[id(i, j, k)] = position.length / 3
    position.push(v.x, v.y, v.z)
    normal.push(n.x, n.y, n.z)
    c.setRGB(0, 0, 0)
    let sum = 0
    const lit = THREE.MathUtils.smoothstep(n.y, -0.5, 0.6)
    parts.forEach((p, q) => {
      const w = Math.exp(-Math.max(0, p.at(v.x, v.y, v.z)) / (p.melt * 0.16))
      mix.copy(lows[q]).lerp(tops[q], lit)
      c.r += mix.r * w; c.g += mix.g * w; c.b += mix.b * w
      sum += w
    })
    color.push(c.r / sum, c.g / sum, c.b / sum)
  }
  const face = (a: number, b: number, d: number, e: number, flip: boolean) => { if (flip) index.push(a, d, b, a, e, d); else index.push(a, b, d, a, d, e) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const here = values[id(i, j, k)] < 0
    if (here !== values[id(i + 1, j, k)] < 0) face(corner[id(i, j - 1, k - 1)], corner[id(i, j, k - 1)], corner[id(i, j, k)], corner[id(i, j - 1, k)], !here)
    if (here !== values[id(i, j + 1, k)] < 0) face(corner[id(i - 1, j, k - 1)], corner[id(i - 1, j, k)], corner[id(i, j, k)], corner[id(i, j, k - 1)], !here)
    if (here !== values[id(i, j, k + 1)] < 0) face(corner[id(i - 1, j - 1, k)], corner[id(i, j - 1, k)], corner[id(i, j, k)], corner[id(i - 1, j, k)], !here)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  return g
}
