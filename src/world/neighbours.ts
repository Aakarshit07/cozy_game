import * as THREE from 'three'
import { BLOCK, Bits, box, chip, mesh } from './bits'
import { designHouse } from './house/design'
import { makeHouse } from './house/house'
import { homely, makeHeaps } from './house/paints'
import type { HouseRecipe } from './house/recipe'
import { lambert } from './mist'
import { NEIGHBOURS, besideHouse, height, rng } from './terrain'

const TEAR = { along: 0.2, down: 1.62, wide: 0.86, tall: 0.92, rafters: [-0.42, 0.05, 0.5] }
const PAPER = lambert({ color: '#f6ecd2', emissive: '#f6ecd2', emissiveIntensity: 0.14, side: THREE.DoubleSide })
const WOOD = lambert({ color: '#9a7a58' }), PALE = lambert({ color: '#b99a70' }), IRON = lambert({ color: '#4d474f', side: THREE.DoubleSide }), CLOTH = lambert({ color: '#d2bd92' })
const CAP = lambert({ color: '#b5623f' }), STALK = lambert({ color: '#efe2c8' }), PRINT = lambert({ color: '#5d4c38' }), RED = lambert({ color: '#c8424a', side: THREE.DoubleSide })

export function broken(seed: number): HouseRecipe {
  const made = designHouse(seed), { lantern: _, ...parts } = made.parts, chimney = Object.values(parts).find((p) => p.kind === 'chimney') as { x: number }
  const at = -Math.sign(chimney.x) * made.size.width * TEAR.along
  return { ...made, parts, quirks: ['weathered'], states: { roof: 'torn', 'front window 1': 'broken', door: 'open' }, tear: { ...TEAR, at, rafters: TEAR.rafters.map((x) => at + x) } }
}
export const HOUSES = NEIGHBOURS.map((n) => ({ ...n, recipe: broken(n.seed) }))
export const doorOf = (i: number) => (HOUSES[i].recipe.parts.door as { at: number }).at

function rubble(seed: number, wide: number, deep: number) {
  const r = rng(seed), g = new THREE.Group(), planks = new Bits(box(1, 0.05, 0.15, 0.01), WOOD), tiles = new Bits(chip(0.3, 0.05, 0.24, 0.02), lambert({}))
  for (let i = 0; i < 7; i++) planks.add([(r() - 0.5) * wide * 1.1, 0.05 + r() * 0.06, deep / 2 + 0.9 + r() * 1.8], [(r() - 0.5) * 0.16, r() * 3.1, (r() - 0.5) * 0.16], [0.6 + r() * 0.8, 1, 1], ['#ffffff', '#d8c9b8', '#bba890'][i % 3])
  for (let i = 0; i < 22; i++) tiles.add([(r() - 0.5) * wide * 1.15, 0.04 + r() * 0.03, deep / 2 + 0.6 + r() * 2.3], [(r() - 0.5) * 0.4, r() * 6.2, (r() - 0.5) * 0.4], 0.7 + r() * 0.4, ['#9c6454', '#8f5c50', '#a4705f', '#7f8d95'][(seed + i) % 4])
  g.add(planks.build(), tiles.build())
  return g
}

function joined(from: THREE.Group) {
  const heaps = new Map<string, THREE.InstancedMesh[]>(), at = new THREE.Matrix4(), color = new THREE.Color(), out: THREE.InstancedMesh[] = []
  from.updateMatrixWorld(true)
  from.traverse((o) => {
    if (!(o instanceof THREE.InstancedMesh) || Array.isArray(o.material)) return
    const key = `${o.geometry.uuid} ${o.material.uuid} ${o.castShadow}`
    heaps.set(key, [...(heaps.get(key) ?? []), o])
  })
  for (const all of heaps.values()) {
    const one = new THREE.InstancedMesh(all[0].geometry, all[0].material, all.reduce((n, m) => n + m.count, 0))
    let k = 0
    for (const m of all) {
      for (let i = 0; i < m.count; i++, k++) { m.getMatrixAt(i, at); one.setMatrixAt(k, at.premultiply(m.matrixWorld)); m.getColorAt(i, color); one.setColorAt(k, color) }
      m.removeFromParent()
      m.dispose()
    }
    one.castShadow = all[0].castShadow
    one.receiveShadow = true
    one.computeBoundingSphere()
    out.push(one)
  }
  return out
}
const FINE = 7
export function makeNeighbours() {
  const first = makeHeaps(), group = new THREE.Group(), shells: { mesh: THREE.InstancedMesh; fine: THREE.BufferGeometry; x: number; z: number }[] = [], slate = box(1, 1, 1, 0.16, 1), rails: { from: { x: number; z: number }; to: { x: number; z: number }; r: number }[] = []
  HOUSES.forEach(({ x, z, turn, recipe, seed }, i) => {
    const { width, depth, height: tall } = recipe.size, heaps = Object.fromEntries(Object.entries(first).map(([name, bits]) => [name, bits.empty()])) as typeof first, house = makeHouse(recipe, () => {}, heaps), w = width / 2 - 0.12, d = depth / 2 - 0.12
    const dark = mesh(new THREE.BoxGeometry(width - 0.7, tall, depth - 0.7), homely(lambert({ color: '#2c2320' })), 0, tall / 2, 0)
    dark.castShadow = false
    house.group.add(dark, rubble(seed, width, depth))
    house.group.position.set(x, height(x, z), z)
    house.group.rotation.y = turn
    group.add(house.group)
    for (const mesh of joined(house.group)) {
      group.add(mesh)
      const kind = mesh.geometry === heaps.tiles.shape ? slate : mesh.geometry === heaps.stones.shape ? mesh.geometry : null
      if (kind) shells.push({ mesh, fine: kind, x, z })
    }
    const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => besideHouse(i, a, b))
    corners.forEach((from, k) => rails.push({ from, to: corners[(k + 1) % 4], r: 0.42 }))
  })
  return {
    group, rails,
    view(eye: { x: number; y: number; z: number }) { for (const s of shells) s.mesh.geometry = Math.hypot(s.x - eye.x, eye.y - 2, s.z - eye.z) < FINE ? s.fine : BLOCK },
  }
}

export function makePot() {
  const g = new THREE.Group(), line: [number, number][] = [[0, 0], [0.13, 0], [0.19, 0.06], [0.2, 0.17], [0.17, 0.22], [0.19, 0.24], [0.165, 0.24], [0.15, 0.21], [0.18, 0.16], [0.16, 0.06], [0, 0.03]]
  const handle = mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 20, Math.PI), IRON, 0, 0.22, 0)
  handle.rotation.x = 0.9
  g.add(mesh(new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), 24), IRON), handle)
  return g
}
export function makeCrate() {
  const g = new THREE.Group()
  for (const y of [0.08, 0.23, 0.38]) for (const s of [-1, 1]) g.add(mesh(box(0.7, 0.12, 0.035, 0.01), PALE, 0, y, s * 0.24), mesh(box(0.035, 0.12, 0.46, 0.01), PALE, s * 0.33, y, 0))
  g.add(mesh(box(0.7, 0.03, 0.5, 0.01), WOOD, 0, 0.44, 0))
  return g
}
export function makeSack() {
  const g = new THREE.Group(), line: [number, number][] = [[0, 0], [0.17, 0.01], [0.22, 0.12], [0.19, 0.28], [0.09, 0.36], [0.06, 0.39], [0.11, 0.46], [0, 0.44]]
  g.add(mesh(new THREE.LatheGeometry(line.map(([a, b]) => new THREE.Vector2(a, b)), 16), CLOTH), mesh(new THREE.TorusGeometry(0.066, 0.014, 6, 14).rotateX(Math.PI / 2), WOOD, 0, 0.385, 0))
  return g
}
export function makePaper(wide = 0.24, tall = 0.3, onWall = false) {
  const m = mesh(new THREE.PlaneGeometry(wide, tall), onWall ? homely(PAPER.clone()) : PAPER)
  m.castShadow = false
  return m
}
export function makeSeedBag() {
  const g = new THREE.Group(), tag = makePaper(0.12, 0.09)
  tag.position.set(0, 0.12, 0.098)
  tag.rotation.x = -0.12
  g.add(mesh(new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.105, 0.09], [0.06, 0.17], [0.03, 0.19], [0.055, 0.24], [0, 0.23]].map(([a, b]) => new THREE.Vector2(a, b)), 14), CLOTH), mesh(new THREE.TorusGeometry(0.034, 0.009, 6, 12).rotateX(Math.PI / 2), RED, 0, 0.188, 0), tag)
  return g
}
export function makeMushrooms(seed: number, log = false) {
  const r = rng(seed), group = new THREE.Group(), fruit = new THREE.Group()
  const cap = new THREE.SphereGeometry(0.075, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 0.8, 1), stalk = new THREE.CylinderGeometry(0.02, 0.028, 0.09, 8)
  if (log) {
    const trunk = mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.3, 12).rotateZ(Math.PI / 2), WOOD, 0, 0.14, -0.2)
    group.add(trunk)
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group(), s = 0.75 + r() * 0.7, a = i * 1.1 + r()
    g.add(mesh(stalk, STALK, 0, 0.045, 0), mesh(cap, CAP, 0, 0.08, 0))
    g.position.set(log ? (i - 2.5) * 0.17 : Math.cos(a) * (0.08 + r() * 0.16), 0, log ? 0.08 + r() * 0.12 : Math.sin(a) * (0.08 + r() * 0.16))
    g.rotation.set((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35)
    g.scale.setScalar(s)
    fruit.add(g)
  }
  group.add(fruit)
  return { group, fruit }
}
export function makePrints(points: { x: number; z: number }[], small = 1) {
  const pad = new THREE.CircleGeometry(0.045, 10).rotateX(-Math.PI / 2), prints = new Bits(pad, PRINT)
  points.forEach((p, i) => {
    const q = points[Math.min(points.length - 1, i + 1)], o = points[Math.max(0, i - 1)], turn = Math.atan2(q.x - o.x, q.z - o.z), side = i % 2 ? 0.09 : -0.09
    const put = (across: number, ahead: number, s: number) => { const x = p.x + Math.cos(turn) * across + Math.sin(turn) * ahead, z = p.z - Math.sin(turn) * across + Math.cos(turn) * ahead; prints.add([x, height(x, z) + 0.035, z], [0, turn, 0], s) }
    put(side * small, 0, 1.15 * small)
    for (const [a, b] of [[-0.05, 0.065], [0, 0.085], [0.05, 0.065]]) put((side + a) * small, b * small, 0.5 * small)
  })
  return prints.build(false)
}
export function makeTin() {
  const wave = new THREE.PlaneGeometry(0.62, 0.46, 24, 1), p = wave.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 42) * 0.014)
  wave.computeVertexNormals()
  return mesh(wave, lambert({ color: '#9aa7ab', side: THREE.DoubleSide }))
}
export function makeToken(kind: 'ribbon' | 'button') {
  const g = new THREE.Group()
  if (kind === 'button') {
    const disc = new THREE.Shape().absarc(0, 0, 0.075, 0, Math.PI * 2)
    for (const [x, y] of [[-0.022, 0.022], [0.022, 0.022], [-0.022, -0.022], [0.022, -0.022]]) disc.holes.push(new THREE.Path().absarc(x, y, 0.011, 0, Math.PI * 2, true))
    g.add(mesh(new THREE.ExtrudeGeometry(disc, { depth: 0.02, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 18 }), PALE), mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.24, 5), STALK, 0, 0.18, 0.01))
    return g
  }
  for (const s of [-1, 1]) {
    const loop = mesh(new THREE.TorusGeometry(0.07, 0.022, 6, 16).scale(1.2, 0.75, 1), RED, s * 0.08, 0.01, 0.02), tail = mesh(new THREE.PlaneGeometry(0.05, 0.3), RED, s * 0.045, -0.17, 0.03)
    loop.rotation.z = s * 0.3
    tail.rotation.z = s * 0.18
    g.add(loop, tail)
  }
  g.add(mesh(new THREE.SphereGeometry(0.032, 10, 8), RED, 0, 0, 0.035))
  return g
}
export function makeSignpost(turn: number) {
  const g = new THREE.Group(), board = new THREE.Shape([[-0.12, -0.11], [0.62, -0.11], [0.8, 0], [0.62, 0.11], [-0.12, 0.11]].map(([x, y]) => new THREE.Vector2(x, y))), arm = mesh(new THREE.ExtrudeGeometry(board, { depth: 0.045, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 1 }), PALE, 0, 1.62, 0)
  arm.rotation.set(0.04, turn - Math.PI / 2, -0.05)
  const pole = mesh(new THREE.CylinderGeometry(0.075, 0.095, 2, 9), WOOD, 0, 0.95, 0)
  pole.rotation.z = 0.05
  g.add(pole, arm, mesh(new THREE.ConeGeometry(0.11, 0.12, 9), WOOD, -0.05, 2, 0))
  return g
}
