import * as THREE from 'three'
import { solidCorners } from './shape.ts'

export function dropEmpty<T extends THREE.BufferGeometry>(g: T): T {
  const p = g.attributes.position as THREE.BufferAttribute, all = g.index?.array ?? Uint32Array.from({ length: p.count }, (_, i) => i)
  const kept = solidCorners(p.array, all)
  if (kept.length < all.length) g.setIndex(kept)
  return g
}
