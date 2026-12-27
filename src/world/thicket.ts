import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLOW } from './buildings'
import { lambert, misty } from './mist'
import { SLIM, SLIM_WIDE, round, solid, turned } from './slim'
import { height, rng } from './terrain'

export const THICKET = { x: -2.6, z: 20 }
const REEDS = [[-1.3, -1.5], [0.7, -1.9], [1.7, -0.3], [-2.1, 0.3], [2.1, 1.1], [-1.1, 1.6], [0.9, 1.8], [-2.5, -0.8], [0.1, 0.9], [2.7, -1.1]]
const POLES = [[-0.6, -0.5], [0.8, 0.2], [0.1, -0.1], [-0.3, 0.5], [0.4, 0.7], [-1, 0.6]]
export const PICKS = { reeds: 3, poles: 2 }
const FLIES = 26

const tint = (g: THREE.BufferGeometry, color: string) => {
  const c = new THREE.Color(color), n = g.attributes.position.count
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3))
  return g
}
function reeds() {
  const r = rng(71), all: THREE.BufferGeometry[] = []
  for (let i = 0; i < 16; i++) {
    const a = r() * 6.283, out = Math.sqrt(r()) * 0.2, tall = 0.95 + r() * 0.55, lean = 0.05 + out * 0.9, head = i % 3 === 0
    const put = (g: THREE.BufferGeometry) => turned(g, lean, a).rotateX(lean).rotateY(a).translate(Math.sin(a) * out, 0, Math.cos(a) * out)
    all.push(put(tint(round(new THREE.CylinderGeometry(0.004, 0.012, tall, 4), (y) => 0.008 - 0.008 * (y / tall)).translate(0, tall / 2, 0), ['#9aa65f', '#b3ab6a', '#86985a'][i % 3])))
    if (head) all.push(put(tint(solid(new THREE.CapsuleGeometry(0.022, 0.13, 3, 7)).translate(0, tall, 0), '#7a5138')))
  }
  return mergeGeometries(all.map((g) => g.index ? g.toNonIndexed() : g))
}
function pole() {
  const r = rng(72), tall = 2.5, all = [tint(new THREE.CylinderGeometry(0.02, 0.034, tall, 7).translate(0, tall / 2, 0), '#8f7657')]
  for (let i = 0; i < 9; i++) {
    const y = 1.2 + i * 0.15, a = i * 2.4, leaf = tint(new THREE.SphereGeometry(0.09, 6, 4).scale(0.75, 0.12, 1.15), ['#8fa65a', '#a3b264', '#7d974f'][i % 3])
    all.push(leaf.translate(0, 0, 0.13).rotateX(-0.35 + r() * 0.3).rotateY(a).translate(0, y, 0))
  }
  return mergeGeometries(all.map((g) => g.index ? g.toNonIndexed() : g))
}

export function makeThicket() {
  const group = new THREE.Group(), skin = lambert({ vertexColors: true }), stems = misty(new THREE.MeshLambertMaterial({ vertexColors: true }), SLIM_WIDE, SLIM), dummy = new THREE.Object3D()
  const spread = (geometry: THREE.BufferGeometry, places: number[][], seed: number, look: THREE.Material = skin) => {
    const m = new THREE.InstancedMesh(geometry, look, places.length), r = rng(seed)
    const spots = places.map(([dx, dz]) => ({ x: THICKET.x + dx, z: THICKET.z + dz, turn: r() * 6.28, size: 0.9 + r() * 0.25, lean: (r() - 0.5) * 0.14 }))
    const show = (i: number, on: boolean) => {
      const s = spots[i]
      dummy.position.set(s.x, height(s.x, s.z) - 0.02, s.z)
      dummy.rotation.set(s.lean, s.turn, -s.lean)
      dummy.scale.setScalar(on ? s.size : 0)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      m.instanceMatrix.needsUpdate = true
    }
    spots.forEach((_, i) => show(i, true))
    m.computeBoundingSphere()
    m.receiveShadow = true
    group.add(m)
    return { spots, show }
  }
  const all = { reeds: spread(reeds(), REEDS, 73, stems), poles: spread(pole(), POLES, 74) }
  const air = new THREE.BufferGeometry(), r = rng(75), flies = Array.from({ length: FLIES }, () => ({ a: r() * 6.28, d: Math.sqrt(r()) * 3.6, p: r() * 6.28, y: 0.4 + r() * 1.5 }))
  air.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLIES * 3), 3))
  const light = new THREE.PointsMaterial({ color: '#e9ff8a', map: GLOW, size: 0.34, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), swarm = new THREE.Points(air, light)
  swarm.frustumCulled = false
  group.add(swarm)
  return {
    group, reeds: all.reeds, poles: all.poles,
    solid: { ...THICKET, r: 0.75, slip: true },
    update(time: number, glowing: number, near: number, to: { x: number; z: number }) {
      swarm.visible = glowing > 0.02
      if (!swarm.visible) return
      const pos = air.attributes.position as THREE.BufferAttribute
      flies.forEach((f, i) => {
        const a = f.a + Math.sin(time * 0.2 + f.p) * 0.6, round = f.a + time * (0.25 + f.d * 0.05), d = 0.75 + f.d * 0.3, k = near * (0.8 + 0.2 * Math.sin(f.p))
        const x = THREE.MathUtils.lerp(THICKET.x + Math.cos(a) * f.d, to.x + Math.cos(round) * d, k), z = THREE.MathUtils.lerp(THICKET.z + Math.sin(a) * f.d, to.z + Math.sin(round) * d, k)
        pos.setXYZ(i, x, height(x, z) + f.y + Math.sin(time * 0.8 + f.p) * 0.3, z)
      })
      pos.needsUpdate = true
      light.opacity = glowing * (0.8 + Math.sin(time * 2.1) * 0.2)
    },
  }
}
