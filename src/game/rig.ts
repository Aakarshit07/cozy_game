import * as THREE from 'three'
import type { Shown } from '../../engine/wardrobe/index.ts'
import { box } from '../world/bits'
import { Bolt, FLAT, KNIT, LEATHER, METAL, clothMaterial, type Paint } from './cloth'
import { sewOutfit, wardrobe, type Bolts } from './clothes'
import { EXPRESSIONS, FACES, growth, makeFeatures, type Mood } from './faces'
import { eye } from './pieces/head'

export type Rig = {
  body: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]
  legs: THREE.Group[]; shins: THREE.Group[]; arms: THREE.Group[]
  feet: THREE.Group[]; elbows: THREE.Group[]
  axe: THREE.Group; scarf: THREE.Mesh
  carried: THREE.Group; logs: THREE.Mesh[]
  flow: { value: number }
  show: { value: number }
  dress: (look: Shown[]) => void
  express: (mood: Mood) => void
  settle: (dt: number) => void
}

export function makeRig(): Rig {
  const group = (parent: THREE.Object3D | null, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g }
  const body = group(null), flow = { value: 0 }, show = { value: 0 }
  const pair = <T,>(f: (s: number) => T) => [f(-1), f(1)]
  const legs = pair((s) => group(body, s * 0.085, 0.62)), shins = legs.map((l) => group(l, 0, -0.28)), arms = pair((s) => group(body, s * 0.155, 1.09))
  const ankle = (): [number, number, number] => [0, -0.24, 0], bend = (i: number): [number, number, number] => [i ? 0.016 : -0.016, -0.19, 0.008]
  const feet = shins.map((l) => group(l, ...ankle())), elbows = arms.map((a, i) => group(a, ...bend(i)))
  const head = group(body, 0, 1.44), axe = group(elbows[1], 0.014, -0.23, 0.152), carried = group(body)
  axe.rotation.x = 1.35
  carried.visible = false
  const down = new THREE.Vector3(), angle = (limb: THREE.Group) => { down.set(0, -1, 0).applyQuaternion(limb.quaternion); return Math.atan2(-down.z, -down.y) }
  const swing = (read: () => [number, number]) => { const v = new THREE.Vector2(); return { get value() { return v.set(...read()) } } }
  const joints = Array.from({ length: 4 }, () => new THREE.Vector3()), turned = new THREE.Matrix3(), pose = new THREE.Matrix4()
  const sway = { go: flow, show, head: { get value() { return turned.setFromMatrix4(pose.makeRotationFromQuaternion(head.quaternion)) } }, legs: swing(() => [angle(legs[0]), angle(legs[1])]), joints: { get value() { legs.forEach((l, i) => { joints[i].copy(shins[i].position).applyQuaternion(l.quaternion).add(l.position); joints[i + 2].set(...ankle()).applyQuaternion(shins[i].quaternion).applyQuaternion(l.quaternion).add(joints[i]) }); return joints } }, arms: swing(() => [arms[0].rotation.x, arms[1].rotation.x]) }
  const material = clothMaterial(sway)
  const mesh = (parent: THREE.Object3D, g = new THREE.BufferGeometry(), x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, material)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    parent.add(o)
    return o
  }
  const single = (g: THREE.BufferGeometry, c: Paint, f = {}) => { const b = new Bolt(); b.add(g, c, f); return b.sew() }

  const eyes = pair((s) => mesh(head, single(eye(), '#30231d', FLAT), s * 0.056, 0.012, 0.1475))
  for (const e of eyes) e.castShadow = false
  const features = makeFeatures({ get value() { return eyes[0].scale.y } })
  const scarf = mesh(body, undefined, 0.06, 1.23, -0.12)
  const cloths = { body: mesh(body), head: mesh(head), face: mesh(body), scarf, legs: legs.map((l) => mesh(l)), shins: shins.map((l) => mesh(l)), arms: arms.map((l) => mesh(l)), feet: feet.map((l) => mesh(l)), elbows: elbows.map((l) => mesh(l)) }

  cloths.face.material = clothMaterial(sway, features.paint)

  const tool = new Bolt(), edge = new THREE.Shape()
  tool.add(new THREE.CylinderGeometry(0.014, 0.018, 0.66, 8), '#6a4c35', LEATHER)
  edge.moveTo(0, -0.028)
  edge.quadraticCurveTo(0.06, -0.03, 0.115, -0.085)
  edge.quadraticCurveTo(0.145, 0, 0.115, 0.06)
  edge.quadraticCurveTo(0.06, 0.03, 0, 0.03)
  tool.add(new THREE.ExtrudeGeometry(edge, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, curveSegments: 8 }).translate(0, 0, -0.006).rotateY(-Math.PI / 2), '#a9adab', METAL, [0, 0.27, 0.02])
  tool.add(box(0.034, 0.06, 0.06, 0.01), '#a9adab', METAL, [0, 0.27, 0])
  mesh(axe, tool.sew())

  const logs = [0, 1, 2, 3].map((i) => {
    const l = mesh(carried, single(new THREE.CylinderGeometry(0.066, 0.07, 0.56, 9).rotateZ(Math.PI / 2 + (i % 2 ? 0.05 : -0.04)), '#7a5a40', LEATHER), 0, 0.92 + ((i / 2) | 0) * 0.125, -0.335 - (i % 2) * 0.12)
    l.visible = false
    return l
  })
  const ropes = new Bolt()
  for (const x of [-0.13, 0.13]) {
    const loop = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new THREE.Vector3(x * (1 - Math.max(0, Math.cos(a)) * 0.25), 1.0 + Math.sin(a) * 0.19, -0.155 + Math.cos(a) * 0.385) }), true)
    ropes.add(new THREE.TubeGeometry(loop, 40, 0.012, 6, true), '#a98c5f', { ...KNIT, fuzz: 0.3 })
  }
  mesh(carried, ropes.sew())

  const dress = (look: Shown[]) => {
    const face = look.find((l) => l.slot === 'skin')!.piece, drawn = face in FACES, two = () => [new Bolt(), new Bolt()], bolts: Bolts = { body: new Bolt(), head: new Bolt(undefined, growth(face)), face: new Bolt(), scarf: new Bolt(), legs: two(), shins: two(), arms: two(), feet: two().map(() => new Bolt(ankle())), elbows: two().map((_, i) => new Bolt(bend(i))) }
    sewOutfit(bolts, look)
    for (const e of eyes) e.visible = !drawn
    if (drawn) features.wear(face, look.find((l) => l.slot === 'hair')!.colors[0])
    const swap = (m: THREE.Mesh, b: Bolt) => { m.geometry.dispose(); m.geometry = b.sew(); m.visible = m.geometry.attributes.position.count > 0 }
    for (const k of ['body', 'head', 'face', 'scarf'] as const) swap(cloths[k], bolts[k])
    for (const k of ['legs', 'shins', 'arms', 'feet', 'elbows'] as const) cloths[k].forEach((m, i) => swap(m, bolts[k][i]))
  }
  dress(wardrobe.look())
  return { body, head, eyes, legs, shins, arms, feet, elbows, axe, scarf, carried, logs, flow, show, dress, express: (mood) => features.express(EXPRESSIONS[mood]), settle: features.update }
}
