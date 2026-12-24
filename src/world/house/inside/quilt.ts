import * as THREE from 'three'

export type Quilt = { wide: number; long: number; drop: number; foot: number; round: number; across: number; along: number; colours: string[]; seed: number }
const STEPS = 4, PUFF = 0.022

const fold = (past: number, round: number) => {
  if (past <= 0) return { out: past, down: 0 }
  const a = Math.min(Math.PI / 2, past / round)
  return { out: Math.sin(a) * round, down: (1 - Math.cos(a)) * round + Math.max(0, past - (round * Math.PI) / 2) }
}

export function quiltShape(q: Quilt) {
  const half = q.wide / 2 - q.round, end = q.long - q.round, reach = half + q.drop, whole = end + q.foot
  const at = (u: number, v: number, puff: number, to = new THREE.Vector3()) => {
    const side = fold(Math.abs(u) - half, q.round), foot = fold(v - end, q.round), down = Math.max(side.down, foot.down)
    const flare = down * (0.1 + 0.07 * Math.sin(u * 9 + v * 11)), s = Math.sign(u)
    const nx = s * Math.min(1, side.down * 6), nz = Math.min(1, foot.down * 6), up = 1 - Math.min(1, down * 5)
    return to.set(s * (half + side.out + (side.down ? flare : 0)) + nx * puff, puff * up - down, end + foot.out + (foot.down ? flare : 0) + nz * puff)
  }
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], color = new THREE.Color(), p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3()
  const height = (u: number, v: number) => {
    const cu = ((u + reach) / (2 * reach)) * q.across, cv = (v / whole) * q.along
    return PUFF * Math.pow(Math.abs(Math.sin(cu * Math.PI) * Math.sin(cv * Math.PI)), 0.45)
  }
  const spot = (u: number, v: number, to: THREE.Vector3) => at(u, v, height(u, v), to)
  for (let i = 0; i < q.across; i++) for (let j = 0; j < q.along; j++) {
    const first = pos.length / 3
    color.set(q.colours[(i * 2 + j * 3 + ((i * j) % 2) + q.seed) % q.colours.length])
    for (let x = 0; x <= STEPS; x++) for (let y = 0; y <= STEPS; y++) {
      const u = ((i + x / STEPS) / q.across) * 2 * reach - reach, v = ((j + y / STEPS) / q.along) * whole, seam = x % STEPS && y % STEPS ? 1 : 0.8, e = 0.012
      spot(u, v, p)
      spot(u + e, v, a).sub(spot(u - e, v, b))
      const along = spot(u, v + e, new THREE.Vector3()).sub(spot(u, v - e, b))
      along.cross(a).normalize()
      pos.push(p.x, p.y, p.z)
      nor.push(along.x, along.y, along.z)
      col.push(color.r * seam, color.g * seam, color.b * seam)
      if (x < STEPS && y < STEPS) { const k = first + x * (STEPS + 1) + y; idx.push(k, k + 1, k + STEPS + 1, k + 1, k + STEPS + 2, k + STEPS + 1) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}
