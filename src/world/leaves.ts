import * as THREE from 'three'
import { misty, softLeaf } from './mist'
import { rng } from './terrain'

type Kind = 'tree' | 'ivy' | 'fern'

/**
 * Draws a sprig of many small leaves. One flat card carrying a sprig gives far
 * finer foliage than modelling every leaf, for a fraction of the cost.
 */
function sprig(kind: Kind) {
  const S = 256, c = document.createElement('canvas'), r = rng(kind.length * 31)
  c.width = c.height = S
  const x = c.getContext('2d')!
  const leaf = (px: number, py: number, a: number, len: number, wide: number, tone: number) => {
    x.save()
    x.translate(px, py)
    x.rotate(a)
    const g = x.createLinearGradient(-wide, 0, wide, 0)
    const t = (k: number) => `rgb(${Math.min(255, tone * k)},${Math.min(255, tone * k)},${Math.min(255, tone * k * 0.97)})`
    g.addColorStop(0, t(0.9))
    g.addColorStop(0.49, t(0.98))
    g.addColorStop(0.51, t(1.06))
    g.addColorStop(1, t(1.12))
    x.fillStyle = g
    x.beginPath()
    if (kind === 'ivy') { // three soft points
      x.moveTo(0, 0)
      x.bezierCurveTo(-wide * 1.1, -len * 0.05, -wide * 1.5, -len * 0.4, -wide * 1.15, -len * 0.55)
      x.quadraticCurveTo(-wide * 0.6, -len * 0.55, -wide * 0.5, -len * 0.62)
      x.quadraticCurveTo(-wide * 0.3, -len * 0.9, 0, -len)
      x.quadraticCurveTo(wide * 0.3, -len * 0.9, wide * 0.5, -len * 0.62)
      x.quadraticCurveTo(wide * 0.6, -len * 0.55, wide * 1.15, -len * 0.55)
      x.bezierCurveTo(wide * 1.5, -len * 0.4, wide * 1.1, -len * 0.05, 0, 0)
    } else {
      x.moveTo(0, 0)
      x.bezierCurveTo(-wide * 1.3, -len * 0.3, -wide, -len * 0.8, 0, -len)
      x.bezierCurveTo(wide, -len * 0.8, wide * 1.3, -len * 0.3, 0, 0)
    }
    x.fill()
    x.restore()
  }
  if (kind === 'fern') for (let i = 26; i > 0; i--) { // one arching frond, base at the top of the canvas
    const t = i / 27, len = S * 0.44 * Math.sin(Math.PI * (0.16 + t * 0.82)) + 6
    for (const side of [-1, 1]) leaf(S / 2, t * S * 0.93, side * (Math.PI / 2 + 0.5), len, 7.5, 190 + t * 40)
  }
  const n = kind === 'ivy' ? 30 : kind === 'fern' ? 0 : 150
  for (let i = 0; i < n; i++) {
    const k = i / n, a = r() * 6.283, d = Math.sqrt(1 - k * 0.92) * S * 0.37 * (0.75 + r() * 0.3)
    const len = (kind === 'ivy' ? 54 : 25) * (0.75 + r() * 0.45)
    const px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d
    leaf(px - Math.sin(a) * len * 0.2, py + len * 0.35, kind === 'ivy' ? Math.PI + (r() - 0.5) * 1.6 : a + Math.PI / 2 + (r() - 0.5) * 1.7, len, len * (kind === 'ivy' ? 0.36 : 0.27), kind === 'tree' ? 204 + k * 20 + (r() - 0.5) * 10 : 188 + k * 50 + (r() - 0.5) * 22)
  }
  // Give the empty pixels leaf colour too, or far-away leaves pick up dark edges.
  const img = x.getImageData(0, 0, S, S), data = new Uint8Array(img.data)
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] < 200) data[i] = data[i + 1] = data[i + 2] = 196
  // Smaller copies for far away, each keeping as much leaf cover as the original.
  // Without this, distant crowns break up into glitter.
  const cover = (d: Uint8Array, k: number) => { let c = 0; for (let i = 3; i < d.length; i += 4) if (d[i] * k > 107) c++; return c / (d.length / 4) }
  const want = cover(data, 1), mips = [{ data, width: S, height: S }]
  for (let w = S / 2; w >= 1; w /= 2) {
    const from = mips[mips.length - 1], d = new Uint8Array(w * w * 4)
    for (let y = 0; y < w; y++) for (let x2 = 0; x2 < w; x2++) for (let c = 0; c < 4; c++) {
      const at = (i: number, j: number) => from.data[((y * 2 + j) * w * 2 + x2 * 2 + i) * 4 + c]
      d[(y * w + x2) * 4 + c] = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1)) / 4
    }
    mips.push({ data: d, width: w, height: w })
  }
  for (const m of mips.slice(1)) {
    let lo = 0.5, hi = 6
    for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; if (cover(m.data, k) < want) lo = k; else hi = k }
    for (let i = 3; i < m.data.length; i += 4) m.data[i] = Math.min(255, m.data[i] * hi)
  }
  const t = new THREE.DataTexture(data, S, S)
  t.mipmaps = mips
  t.colorSpace = THREE.SRGBColorSpace
  t.generateMipmaps = false
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.magFilter = THREE.LinearFilter
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}
const cache = new Map<Kind, THREE.Texture>()
const texture = (k: Kind) => cache.get(k) ?? cache.set(k, sprig(k)).get(k)!

export function sprigMaterial(kind: Kind, vertex = '', vertexColors = false, seeThrough = kind === 'tree') {
  const m = new THREE.MeshLambertMaterial({ map: texture(kind), alphaTest: 0.42, side: THREE.DoubleSide, vertexColors })
  m.alphaToCoverage = true
  m.userData.seeThrough = seeThrough
  return softLeaf(misty(m, vertex), 'sprig' + seeThrough + vertex.length + vertexColors)
}

/** A gently cupped card for ivy and garden greenery. Faces +Z. */
export function sprigCard(size: number) {
  const g = new THREE.PlaneGeometry(size, size, 2, 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getX(i) ** 2 + p.getY(i) ** 2) * (0.9 / size))
  return g
}
