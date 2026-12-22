import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { FLOAT_GLSL, bakeLake } from '../../engine/water/index.ts'
import { createWater, reflects } from '../../engine/water/water.three.ts'
import { makeDucks } from './critters'
import { AWAKE, lambert, mist, mistGLSL, misty, softLeaf } from './mist'
import { rockGeometry } from './plants'
import type { Sky } from './sky'
import { HEARTH, POND, WATER_Y, groundColor, height, rng, shoreDistance } from './terrain'

const dummy = new THREE.Object3D()

/** Where a line from the middle of the pond reaches this shore distance. */
export function pondEdge(angle: number, gap: number) {
  let d = 1
  while (d < 16 && shoreDistance(POND.x + Math.cos(angle) * d, POND.z + Math.sin(angle) * d) < gap) d += 0.05
  return { x: POND.x + Math.cos(angle) * d, z: POND.z + Math.sin(angle) * d, d }
}

const tinted = (g: THREE.BufferGeometry, color: (x: number, y: number, z: number) => THREE.Color) => {
  const p = g.attributes.position, out = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) color(p.getX(i), p.getY(i), p.getZ(i)).toArray(out, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  g.deleteAttribute('uv')
  return g.index ? g.toNonIndexed() : g
}
const blend = (a: string, b: string) => { const from = new THREE.Color(a), to = new THREE.Color(b), c = new THREE.Color(); return (t: number) => c.lerpColors(from, to, THREE.MathUtils.clamp(t, 0, 1)) }

/** One tapering leaf or petal that starts upright and arches over by `lean` radians. */
function ribbon(len: number, wide: number, lean0: number, lean: number, turn: number, low: string, tip: string, fat = 0.35) {
  const steps = 5, pos: number[] = [], shade = blend(low, tip), idx: number[] = [], col: number[] = []
  let y = 0, z = 0
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, a = lean0 + lean * t * t, w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, fat + t * (1 - fat))), 0.8)
    if (i) { y += (Math.cos(a) * len) / steps; z += (Math.sin(a) * len) / steps }
    pos.push(-w, y, z, w, y, z)
    for (let k = 0; k < 2; k++) shade(t).toArray(col, col.length)
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.rotateY(turn).computeVertexNormals()
  return g.toNonIndexed()
}

function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, at: { x: number; y: number; z: number; s: number; turn?: number; tilt?: number; color?: string }[], r: () => number) {
  const m = new THREE.InstancedMesh(geo, mat, at.length)
  at.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z)
    dummy.rotation.set((r() - 0.5) * (p.tilt ?? 0), p.turn ?? r() * 6.283, (r() - 0.5) * (p.tilt ?? 0))
    dummy.scale.setScalar(p.s)
    dummy.updateMatrix()
    m.setMatrixAt(i, dummy.matrix)
    if (p.color) m.setColorAt(i, new THREE.Color(p.color))
  })
  m.receiveShadow = true
  return m
}
const leafy = (vertex: string, key: string, header = '') => softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), vertex, header), key)

/** Lifts and rocks a thing on the water; it lies still until the pond wakes. */
const AFLOAT = `${AWAKE}
  vec3 fl = floatAt(ip, uTime)*awake;
  transformed.y += fl.x*.009 + (transformed.x*fl.z-transformed.z*fl.y)*.03;`

function makeReeds(r: () => number) {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < 12; i++) {
    const a = r() * 6.283, d = r() * 0.17
    parts.push(ribbon(0.8 + r() * 0.75, 0.017 + r() * 0.01, 0.04 + r() * 0.12, 0.25 + r() * 0.95, a, '#4d6b35', i % 4 ? '#93aa55' : '#b9b266', 0.42).translate(Math.sin(a) * d, 0, Math.cos(a) * d))
  }
  const stem = blend('#5d7a3c', '#a3a55c'), head = blend('#6b4430', '#8f6041')
  for (let i = 0; i < 3; i++) {
    const h = 1.15 + r() * 0.5, x = (r() - 0.5) * 0.26, z = (r() - 0.5) * 0.26
    parts.push(tinted(new THREE.CylinderGeometry(0.006, 0.011, h, 4, 1, true).translate(x, h / 2, z), (_, y) => stem(y / h)))
    if (i < 2) parts.push(tinted(new THREE.CapsuleGeometry(0.027, 0.15, 2, 6).translate(x, h - 0.1, z), (_, y) => head((y - h + 0.2) * 4)))
  }
  // thick stands with open shore between them, and a wide gap where the path side meets the water
  const stands: [number, number, number][] = [[1.62, 0.26, 24], [2.5, 0.2, 17], [3.25, 0.3, 26], [4.2, 0.2, 18], [4.78, 0.16, 12], [5.65, 0.24, 24], [6.2, 0.06, 5], [0.98, 0.05, 4]]
  const at = stands.flatMap(([a, wide, n]) => Array.from({ length: n }, () => {
    const off = (r() + r() + r()) / 1.5 - 1, e = pondEdge(a + off * wide, -0.75 + r() * 1.05 + Math.abs(off) * 0.3)
    return { x: e.x, y: height(e.x, e.z) - 0.03, z: e.z, s: (0.82 + r() * 0.42) * (1 - Math.abs(off) * 0.3), tilt: 0.16 }
  }))
  return instanced(mergeGeometries(parts), leafy('transformed.x += (sin(uTime*1.1+instanceMatrix[3].x*.8)*.05+sin(uTime*2.3+instanceMatrix[3].z*3.)*.014)*position.y*position.y;', 'reed'), at, r)
}

function makeLilies(r: () => number) {
  // a notched leaf with a turned-up rim and pale veins
  const pos: number[] = [0, 0, 0], col: number[] = [], idx: number[] = [], n = 22, c = new THREE.Color()
  c.set('#a7bd6c').toArray(col, 0)
  for (const [ring, tone] of [[0.24, '#7fa455'], [0.39, '#6c9850'], [0.43, '#8f9a58']] as const) for (let i = 0; i <= n; i++) {
    const a = 0.16 + (i / n) * 5.96, w = ring * (1 + Math.sin(a * 5) * 0.025)
    pos.push(Math.cos(a) * w, ring > 0.4 ? 0.022 + Math.sin(a * 3) * 0.012 : 0.004, Math.sin(a) * w)
    c.set(tone).multiplyScalar(i % 3 ? 0.95 : 1.12).toArray(col, col.length)
  }
  for (let i = 0; i < n; i++) {
    idx.push(0, 2 + i, 1 + i)
    for (const k of [1, 1 + n + 1]) idx.push(k + i, k + i + 1, k + n + 1 + i, k + i + 1, k + n + 2 + i, k + n + 1 + i)
  }
  const pad = new THREE.BufferGeometry()
  pad.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  pad.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  pad.setIndex(idx)
  pad.computeVertexNormals()

  const bloom = mergeGeometries([
    ...[0, 1, 2].flatMap((k) => Array.from({ length: 8 - k }, (_, i) => ribbon(0.13 - k * 0.018, 0.026, 1.25 - k * 0.42, -0.35, i * (6.283 / (8 - k)) + k * 0.4, '#fff1ec', k ? '#f7b9c6' : '#ee9fb4', 0.2))),
    tinted(new THREE.SphereGeometry(0.026, 7, 5).translate(0, 0.045, 0), () => new THREE.Color('#ffcf57')),
  ])
  // lit from above like the meadow's flowers, so they stay bright on dark water
  const up = bloom.attributes.normal
  for (let i = 0; i < up.count; i++) up.setXYZ(i, up.getX(i) * 0.3, 1, up.getZ(i) * 0.3)
  type Spot = { x: number; y: number; z: number; s: number; color?: string }
  const pads: Spot[] = [], blooms: Spot[] = []
  for (const [a, gap, many] of [[1.35, 1.7, 13], [2.75, 1.5, 9], [3.75, 1.9, 12], [5.25, 1.6, 12], [0.25, 1.3, 7]]) {
    const mid = pondEdge(a, -gap)
    for (let i = 0, tries = 0; i < many && tries < 200; tries++) {
      const t = r() * 6.283, d = Math.sqrt(r()) * 1.75, x = mid.x + Math.cos(t) * d, z = mid.z + Math.sin(t) * d, s = i < 2 ? 1.05 + r() * 0.35 : 0.4 + r() * 0.65
      if (shoreDistance(x, z) > -0.55 || pads.some((p) => Math.hypot(p.x - x, p.z - z) < (p.s + s) * 0.4)) continue
      pads.push({ x, y: WATER_Y + 0.028, z, s, color: ['#ffffff', '#f2f4d8', '#e6f0dc'][i % 3] })
      if (i === 1 || i === 4 || i === 8) blooms.push({ x: x + 0.1, y: WATER_Y + 0.035, z, s: 1.35 + r() * 0.5 })
      i++
    }
  }
  return {
    pads: instanced(pad, leafy(AFLOAT, 'pad', FLOAT_GLSL), pads, r),
    // flowers stay closed until the pond wakes
    blooms: instanced(bloom, leafy(`${AFLOAT}\n transformed *= mix(.35,1.,awake); transformed.xz *= mix(.4,1.,awake);`, 'lotus', FLOAT_GLSL), blooms, r),
    spots: pads,
  }
}

function makeStones(r: () => number) {
  const m = new THREE.MeshLambertMaterial({ color: '#a8a097', flatShading: true })
  m.userData.paint = /* glsl */ `
    float dry = vWp.y-(${WATER_Y});
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.31,.12)*(.7+.6*pn(vWp*9.)), smoothstep(.45,.62,pn(vWp*2.7+4.))*smoothstep(.12,.3,dry)*.75);
    diffuseColor.rgb *= mix(vec3(.5,.52,.47),vec3(1.),smoothstep(.015,.075,dry+(pn(vWp*6.)-.5)*.05));`
  const at: { x: number; y: number; z: number; s: number; tilt: number; color: string }[] = []
  // each family: a big one in the shallows, smaller ones gathered round it
  for (const [a, big, n] of [[0.72, 0.62, 5], [1.18, 1.15, 7], [2.12, 0.95, 6], [2.95, 0.7, 4], [3.85, 1.25, 7], [5.12, 1.05, 6], [6.02, 0.75, 5]]) {
    const mid = pondEdge(a, -0.32)
    for (let i = 0; i < n; i++) {
      const t = r() * 6.283, d = i ? big * 0.5 + r() * 0.75 : 0, x = mid.x + Math.cos(t) * d, z = mid.z + Math.sin(t) * d, s = i ? big * (0.2 + r() * 0.32) : big
      at.push({ x, y: height(x, z) + s * 0.12, z, s, tilt: 0.5, color: ['#ffffff', '#efe6dc', '#dfe4e2'][i % 3] })
    }
  }
  const mesh = instanced(rockGeometry(17), misty(m), at, r)
  mesh.castShadow = true
  return mesh
}

/** Dragonflies hover, dart, and now and then touch the water. Petals settle on it and drift. */
function makeSmallLife(r: () => number, ring: (x: number, z: number, s: number) => void) {
  const body = blend('#2f8f9c', '#7fd6c8')
  const wing = (s: number, z: number) => tinted(new THREE.CircleGeometry(0.075, 8).scale(1, 0.17, 1).rotateX(-Math.PI / 2).rotateY(s * z * 5).translate(s * 0.08, 0.012, z), () => new THREE.Color('#bcd9d6'))
  const fly = mergeGeometries([
    tinted(new THREE.CapsuleGeometry(0.008, 0.17, 2, 5).rotateX(Math.PI / 2).translate(0, 0, -0.06), (_, _y, z) => body((z + 0.15) * 5)),
    tinted(new THREE.SphereGeometry(0.018, 6, 5).translate(0, 0, 0.045), () => new THREE.Color('#2d6470')),
    ...[1, -1].flatMap((s) => [wing(s, 0.025), wing(s, -0.02)]),
  ])
  const flies = new THREE.InstancedMesh(fly, leafy('transformed.y += abs(position.x)*sin(uTime*70.+position.z*40.)*.5;', 'dragonfly'), 5)
  const inside = (gap: number) => { for (;;) { const a = r() * 6.283, d = Math.sqrt(r()) * 9, x = POND.x + Math.cos(a) * d, z = POND.z + Math.sin(a) * d; if (shoreDistance(x, z) < gap) return { x, z } } }
  const darts = Array.from({ length: 5 }, (_, i) => {
    const p = inside(-0.5), at = new THREE.Vector3(p.x, WATER_Y + 0.7, p.z)
    flies.setColorAt(i, new THREE.Color(['#ffffff', '#ffd9c0', '#d8e2ff'][i % 3]))
    return { at, to: at.clone(), wait: r() * 3, turn: r() * 6, dip: false }
  })

  const petals = new THREE.InstancedMesh(ribbon(0.13, 0.045, 1.35, 0.3, 0, '#fff4ee', '#f8c2cc', 0.2).translate(0, 0, -0.06), leafy('', 'petal'), 12)
  const drops = Array.from({ length: 12 }, (_, i) => ({ x: 0, z: 0, age: -i * 2.1, spin: r() * 6, landed: false }))
  const FALL = 5, REST = 20
  for (const m of [flies, petals]) m.frustumCulled = false
  let nextFish = 6, echo = 0, fish = { x: 0, z: 0 }

  return {
    flies, petals,
    update(dt: number, time: number, awake: boolean, night: number) {
      flies.visible = awake && night < 0.45
      petals.visible = awake
      if (!awake) return
      if (flies.visible) darts.forEach((d, i) => {
        d.wait -= dt
        if (d.wait < 0) {
          if (d.dip) ring(d.at.x, d.at.z, 0.4)
          d.dip = !d.dip && r() < 0.16
          const p = d.dip ? d.at : inside(0.4)
          d.to.set(p.x, WATER_Y + (d.dip ? 0.04 : 0.35 + r() * 0.75), p.z)
          d.wait = d.dip ? 0.45 : 1.2 + r() * 3
          if (!d.dip) d.turn = Math.atan2(d.to.x - d.at.x, d.to.z - d.at.z)
        }
        d.at.lerp(d.to, 1 - Math.exp(-dt * 3.4))
        dummy.position.copy(d.at)
        dummy.position.y += Math.sin(time * 3 + i * 2) * 0.03
        dummy.rotation.set(0, d.turn, 0)
        dummy.scale.setScalar(1.1)
        dummy.updateMatrix()
        flies.setMatrixAt(i, dummy.matrix)
      })
      flies.instanceMatrix.needsUpdate = true

      drops.forEach((d, i) => {
        d.age += dt
        if (d.age > FALL + REST) { d.age = -r() * 5; d.landed = false }
        if (d.age >= 0 && d.age - dt < 0) Object.assign(d, inside(-1))
        const air = Math.max(0, 1 - d.age / FALL), rest = Math.max(0, d.age - FALL)
        if (!air && !d.landed) { d.landed = true; ring(d.x, d.z, 0.3) }
        dummy.position.set(d.x - air * 3.2 + Math.sin(time * 1.4 + i) * air * 0.5 + rest * 0.012, WATER_Y + 0.022 + air * 4.2, d.z - air * 1.6 + Math.cos(time * 1.1 + i) * air * 0.4 + rest * 0.008)
        dummy.rotation.set(Math.sin(time * 2 + i) * Math.min(1, air * 6), d.spin + time * 0.05 + air * 5, Math.cos(time * 1.7 + i) * Math.min(1, air * 6))
        dummy.scale.setScalar(d.age < 0 ? 0 : Math.min(1, d.age * 2, (FALL + REST - d.age) / 3))
        dummy.updateMatrix()
        petals.setMatrixAt(i, dummy.matrix)
      })
      petals.instanceMatrix.needsUpdate = true

      // a fish, only ever seen as the ring it leaves
      if (time > nextFish) {
        if (nextFish > 6) { fish = inside(-1.5); ring(fish.x, fish.z, 1); echo = 0.4 }
        nextFish = time + 9 + r() * 14
      }
      if (echo > 0 && (echo -= dt) <= 0) ring(fish.x, fish.z, 0.6)
    },
  }
}

/** Copies the solid parts of nearby trees for the reflection alone: no leaf cards, no far slopes. */
function treesForMirror(trees: THREE.Object3D) {
  const out: THREE.InstancedMesh[] = [], m = new THREE.Matrix4(), c = new THREE.Color()
  trees.traverse((o) => {
    const from = o as THREE.InstancedMesh, mat = from.material as THREE.MeshLambertMaterial
    if (!from.isInstancedMesh || mat.alphaTest > 0) return
    const near: number[] = []
    for (let i = 0; i < from.count; i++) {
      from.getMatrixAt(i, m)
      if (Math.hypot(m.elements[12] - POND.x, m.elements[14] - POND.z) < (mat.vertexColors ? 44 : 24)) near.push(i)
    }
    if (!near.length) return
    const copy = new THREE.InstancedMesh(from.geometry, mat, near.length)
    near.forEach((k, i) => {
      from.getMatrixAt(k, m)
      copy.setMatrixAt(i, m)
      if (from.instanceColor) { from.getColorAt(k, c); copy.setColorAt(i, c) }
    })
    out.push(copy)
  })
  return out
}

/** The land around the pond, coarse, for the reflection alone. */
function bankForMirror() {
  const g = new THREE.RingGeometry(6, 62, 44, 11).rotateX(-Math.PI / 2).translate(POND.x, 0, POND.z), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  const c = new THREE.Color()
  return new THREE.Mesh(tinted(g, (x, _, z) => groundColor(x, z, c)), lambert({ vertexColors: true }))
}

export function makePond() {
  const r = rng(71), group = new THREE.Group()
  const water = createWater({
    lake: bakeLake({ ground: height, level: WATER_Y, x: POND.x, z: POND.z, half: 12.5, size: 128 }),
    shallow: '#7ea07a', deep: '#22705f', clarity: 0.65,
    hook: {
      uniforms: mist,
      glsl: `${mistGLSL}
        vec3 waterAir(vec3 c, vec3 p){ return applyMist(c, p); }
        float waterLife(vec3 p){ return 1.-smoothstep(uR-9., uR+1., edgeAt(p.xz)); }`,
    },
  })
  const ring = (x: number, z: number, s: number) => water.ripples.add(x, z, s)
  const lilies = makeLilies(r), life = makeSmallLife(r, ring), ducks = makeDucks(ring)
  const reeds = makeReeds(r), stones = makeStones(r)
  group.add(water.mesh, lilies.pads, reflects(lilies.blooms), reflects(reeds), reflects(stones), reflects(life.flies), life.petals, reflects(ducks.group))

  const glowY = height(HEARTH.x, HEARTH.z) + 2.6, warm = new THREE.Color('#ff9b4a')
  let see = 0, toes = 0, lent: THREE.Object3D | null = null

  return {
    group, water,
    /** Call once when the world is built: gives the pond something to mirror. */
    mirrors(scene: THREE.Scene, sky: Sky, trees: THREE.Object3D) {
      group.add(...[bankForMirror(), ...treesForMirror(trees)].map((o) => reflects(o, true, true)))
      reflects(sky.group)
      // every lamp must be there too, or materials would be rebuilt between the two views
      scene.traverse((o) => { if ((o as THREE.Light).isLight) reflects(o) })
    },
    update(dt: number, time: number, player: { group: THREE.Group; pos: THREE.Vector3; speed: number }, wake: number, sky: Sky) {
      water.update(dt, time)
      const awake = wake > 0.8
      ducks.update(dt, time, awake)
      life.update(dt, time, awake, sky.night)
      const l = water.light
      l.sunDir.copy(sky.sun.position).sub(sky.sun.target.position).normalize()
      l.sun.copy(sky.sun.color).multiplyScalar(sky.sun.intensity / Math.PI)
      l.sky.copy(sky.fill.color).multiplyScalar(sky.fill.intensity / Math.PI)
      l.glowAt.set(HEARTH.x, glowY, HEARTH.z)
      l.glow.copy(warm).multiplyScalar(wake * (0.15 + sky.night * 1.5))

      const shore = shoreDistance(player.pos.x, player.pos.z)
      const close = shore < 5 ? player.group : null
      if (close !== lent) { reflects(player.group, !!close); lent = close }
      toes -= dt
      if (shore < 0.2 && toes < 0) { // toes in the water
        const a = player.group.rotation.y, walking = Math.min(1, player.speed / 3)
        ring(player.pos.x + Math.sin(a) * 0.12, player.pos.z + Math.cos(a) * 0.12, 0.2 + walking * 0.5)
        toes = walking > 0.2 ? 0.36 : 2.6
      }
    },
    /** 1 at the water's edge, 0 from about nine metres away. */
    nearness: (p: THREE.Vector3) => Math.max(0, 1 - Math.max(0, shoreDistance(p.x, p.z)) / 9),
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
      water.reflect(renderer, scene, camera, (on) => {
        if (on) { see = mist.uSee.value; mist.uSee.value = 0 } else mist.uSee.value = see
      })
    },
  }
}
