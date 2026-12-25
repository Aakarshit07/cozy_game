import * as THREE from 'three'
import { layers, type Random } from '../../../../engine/kit/index.ts'
import { dropEmpty } from '../../../../engine/perf/trim.three.ts'
import { Bits, box, mesh, pick } from '../../bits.ts'
import { lambert } from '../../mist'
import gathering from '../../../assets/gathering.jpg'
import type { RoomPaints } from './paints.ts'
import { quiltShape } from './quilt.ts'
import { SIZES, rightward, type Placed, type Size } from './room.ts'

export type Piece = { stand: THREE.Object3D[]; hang?: THREE.Object3D[]; fire?: THREE.Vector3; spot?: THREE.Vector3 }
export type Make = { r: Random; paints: RoomPaints; size: Size; place: Placed; flue: THREE.Vector3 | null; top: number }

const OAK = ['#b98f60', '#ad8356', '#c49a6a'], DARK = '#86654a', IRON = '#4d4a4c', COPPER = ['#d08a5c', '#c47c50'], SAGE = ['#94a88e', '#8ba087', '#9db096'], CLAY = '#e9dfcb'
const STONE = ['#d6c08c', '#c4ae82', '#b9a9a4', '#d0b683', '#aba0aa', '#c9b592']
const QUILT = ['#d98a7e', '#f0dcb4', '#8fb0b4', '#e6b968', '#b7c39a', '#f3e6cf', '#c77a72']

const lathe = (profile: number[][], sides: number) => dropEmpty(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides))
function leg(from: THREE.Vector3, to: THREE.Vector3, thick: number, m: THREE.Material) {
  const way = to.clone().sub(from), long = way.length()
  const o = mesh(new THREE.CylinderGeometry(thick * 0.72, thick, long, 8), m, ...from.clone().add(to).multiplyScalar(0.5).toArray())
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())
  return o
}
const splay = (count: number, turn: number, foot: number, head: number, tall: number, thick: number, m: THREE.Material) => Array.from({ length: count }, (_, i) => {
  const a = turn + (i / count) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
  return leg(new THREE.Vector3(c * foot, 0, s * foot), new THREE.Vector3(c * head, tall, s * head), thick, m)
})

function stool({ r, paints: { tint }, size: { wide, tall } }: Make): Piece {
  const top = wide / 2, m = tint(pick(r, OAK)), seat = lathe([[0, tall - 0.05], [top - 0.03, tall - 0.05], [top, tall - 0.03], [top - 0.005, tall], [top - 0.04, tall + 0.006], [0, tall - 0.012]], 18)
  return { stand: [mesh(seat, m), ...splay(3, r() * 6, top * 0.95, top * 0.55, tall - 0.03, 0.028, tint(DARK))] }
}

function nightstand({ r, paints: { tint }, size: { wide, deep, tall } }: Make): Piece {
  const wood = tint(OAK[1]), dark = tint(DARK), z = deep / 2, stand: THREE.Object3D[] = [mesh(box(wide, 0.045, deep, 0.018, 2), wood, 0, tall - 0.022, z), mesh(box(wide - 0.06, 0.15, deep - 0.06, 0.02, 1), tint(pick(r, OAK)), 0, tall - 0.12, z), mesh(new THREE.SphereGeometry(0.02, 8, 6), tint(COPPER[1]), 0, tall - 0.12, deep - 0.02), mesh(box(wide - 0.08, 0.03, deep - 0.08, 0.012, 1), wood, 0, 0.14, z)]
  for (const x of [-1, 1]) for (const d of [-1, 1]) stand.push(mesh(box(0.045, tall - 0.03, 0.045, 0.014, 1), dark, x * (wide / 2 - 0.04), (tall - 0.03) / 2, z + d * (deep / 2 - 0.04)))
  const brass = tint(COPPER[1])
  stand.push(mesh(lathe([[0, 0], [0.085, 0], [0.09, 0.015], [0.05, 0.03], [0.055, 0.045], [0.075, 0.075], [0.06, 0.105], [0.028, 0.12], [0, 0.12]], 16), brass, 0, tall, z), mesh(lathe([[0.034, 0.125], [0.052, 0.165], [0.05, 0.2], [0.03, 0.25], [0.026, 0.3], [0.024, 0.3], [0.028, 0.25], [0.047, 0.2], [0.049, 0.165], [0.032, 0.128]], 14), tint('#c9d2d0'), 0, tall, z))
  return { stand, spot: new THREE.Vector3(0, tall + 0.18, z) }
}

function pegs({ paints: { tint }, size: { wide } }: Make): Piece {
  const hang: THREE.Object3D[] = [mesh(box(wide, 0.09, 0.03, 0.012, 1), tint(DARK), 0, 1.72, 0.02)]
  for (const x of [-0.24, 0, 0.24]) {
    const peg = mesh(new THREE.CylinderGeometry(0.012, 0.017, 0.1, 8).rotateX(Math.PI / 2 - 0.25), tint(OAK[2]), x, 1.73, 0.075)
    hang.push(peg, mesh(new THREE.SphereGeometry(0.02, 8, 6), tint(OAK[2]), x, 1.742, 0.125))
  }
  return { stand: [], hang, spot: new THREE.Vector3(0, 1.7, 0.09) }
}

const PICTURE = { wide: 0.5, tall: 0.38, y: 1.46, edge: 0.045 }
function picture({ paints: { tint } }: Make): Piece {
  const { wide, tall, y, edge } = PICTURE, wood = tint(DARK), m = lambert({ map: new THREE.TextureLoader().load(gathering, (t) => { t.colorSpace = THREE.SRGBColorSpace }), color: '#ffffff' })
  m.userData.seeThrough = 'home'
  const hang: THREE.Object3D[] = [mesh(new THREE.PlaneGeometry(wide - edge, tall - edge), m, 0, y, 0.022)]
  for (const s of [-1, 1]) hang.push(mesh(box(wide + edge, edge, 0.04, 0.012, 1), wood, 0, y + (s * tall) / 2, 0.02), mesh(box(edge, tall, 0.04, 0.012, 1), wood, (s * wide) / 2, y, 0.02))
  return { stand: [], hang, spot: new THREE.Vector3(0, y, 0.06) }
}

function table({ r, paints: { tint }, size: { wide, tall } }: Make): Piece {
  const round = wide / 2, boards = 5, stand: THREE.Object3D[] = []
  for (let i = 0; i < boards; i++) {
    const a = -round + (i * wide) / boards + 0.004, b = a + wide / boards - 0.008, s = new THREE.Shape(), steps = 6
    for (let k = 0; k <= steps; k++) { const x = a + ((b - a) * k) / steps, y = Math.sqrt(Math.max(0, round * round - x * x)); k ? s.lineTo(x, y) : s.moveTo(x, y) }
    for (let k = steps; k >= 0; k--) { const x = a + ((b - a) * k) / steps; s.lineTo(x, -Math.sqrt(Math.max(0, round * round - x * x))) }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.01, bevelSegments: 1, bevelOffset: -0.008 })
    stand.push(mesh(dropEmpty(g.rotateX(-Math.PI / 2)), tint(pick(r, OAK)), 0, tall - 0.045 + (r() - 0.5) * 0.003, 0))
  }
  stand.push(mesh(new THREE.CylinderGeometry(round * 0.62, round * 0.6, 0.06, 18), tint(DARK), 0, tall - 0.085, 0), ...splay(4, 0.6, round * 0.8, round * 0.5, tall - 0.08, 0.042, tint(DARK)))
  return { stand }
}

function bed({ r, paints: { tint, patches, stripes }, size: { wide, deep } }: Make): Piece {
  const x = wide / 2 - 0.06, wood = tint(OAK[1]), dark = tint(DARK), stand: THREE.Object3D[] = [], top = 0.6
  const post = (px: number, z: number, high: number) => stand.push(
    mesh(new THREE.CylinderGeometry(0.043, 0.052, high, 10), dark, px, high / 2, z), mesh(new THREE.SphereGeometry(0.062, 12, 8), dark, px, high + 0.035, z))
  const panel = (z: number, from: number, side: number, middle: number) => {
    const s = new THREE.Shape(), w = x - 0.02
    s.moveTo(-w, from)
    s.lineTo(w, from)
    s.lineTo(w, side)
    s.bezierCurveTo(w * 0.55, side, w * 0.45, middle, 0, middle)
    s.bezierCurveTo(-w * 0.45, middle, -w * 0.55, side, -w, side)
    stand.push(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 8 }), wood, 0, 0, z))
  }
  for (const s of [-1, 1]) {
    post(s * x, 0.07, 1.04)
    post(s * x, deep - 0.08, 0.76)
    stand.push(mesh(box(0.06, 0.18, deep - 0.2, 0.025, 1), wood, s * (x - 0.01), 0.34, deep / 2))
  }
  panel(0.05, 0.3, 0.84, 1.06)
  panel(deep - 0.1, 0.24, 0.56, 0.72)
  stand.push(mesh(box(wide - 0.16, 0.24, deep - 0.24, 0.09, 3), stripes, 0, top - 0.14, deep / 2 - 0.005))
  const pillow = mesh(box(0.72, 0.17, 0.4, 0.08, 4), stripes, 0.02, top + 0.05, 0.33)
  pillow.rotation.set(-0.22, 0.05, 0.02)
  const turned = mesh(box(wide - 0.1, 0.05, 0.2, 0.024, 2), stripes, 0, top + 0.018, 0.66)
  const cover = mesh(quiltShape({ wide: wide - 0.06, long: deep - 0.86, drop: 0.36, foot: 0.12, round: 0.08, across: 8, along: 7, colours: QUILT, seed: (r() * 7) | 0 }), patches, 0, top - 0.012, 0.72)
  stand.push(pillow, turned, cover)
  return { stand }
}

function worktop({ r, paints: { tint }, size: { wide, deep, tall }, place }: Make): Piece {
  const stand: THREE.Object3D[] = [], hang: THREE.Object3D[] = [], wood = tint(DARK)
  for (const [z, d] of [[deep * 0.27, deep * 0.52], [deep * 0.78, deep * 0.5]]) stand.push(mesh(box(wide, 0.065, d - 0.008, 0.022, 2), tint(pick(r, OAK)), 0, tall - 0.033, z + 0.005))
  stand.push(mesh(box(wide - 0.06, tall - 0.13, deep - 0.12, 0.02, 1), wood, 0, (tall - 0.05) / 2 + 0.02, deep / 2 - 0.04))
  const doors = Math.round(wide / 0.56), w = (wide - 0.12) / doors
  for (let i = 0; i < doors; i++) cupboard(stand, r, tint, -wide / 2 + 0.06 + w * (i + 0.5), w, tall, deep)
  const across = (v: number) => ('on' in place ? rightward(place.on) * (v - place.at) : 0)
  if ('on' in place && place.basin !== undefined) stand.push(...basin(across(place.basin), deep, tall, tint))
  if ('on' in place && place.pans !== undefined) hang.push(...pans(across(place.pans), tint))
  return { stand, hang }
}
function cupboard(stand: THREE.Object3D[], r: Random, tint: RoomPaints['tint'], x: number, w: number, tall: number, deep: number) {
  const m = tint(pick(r, SAGE)), z = deep - 0.075, high = tall - 0.2, planks = 3, each = (w - 0.05) / planks
  for (let i = 0; i < planks; i++) stand.push(mesh(box(each - 0.006, high, 0.04, 0.012, 1), m, x + (i - 1) * each, high / 2 + 0.08, z))
  for (const y of [0.2, high - 0.05]) stand.push(mesh(box(w - 0.09, 0.07, 0.03, 0.012, 1), m, x, y, z + 0.03))
  stand.push(mesh(new THREE.SphereGeometry(0.022, 8, 6), tint(COPPER[1]), x + (r() < 0.5 ? -1 : 1) * (w / 2 - 0.08), high * 0.62, z + 0.045))
}
function basin(x: number, deep: number, tall: number, tint: RoomPaints['tint']) {
  const bowl = lathe([[0, 0], [0.13, 0], [0.19, 0.03], [0.235, 0.12], [0.255, 0.155], [0.25, 0.17], [0.23, 0.165], [0.2, 0.11], [0.15, 0.045], [0, 0.035]], 24).scale(1.28, 1, 0.92)
  const tap = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.26, 0], [0, 0.34, 0.05], [0, 0.32, 0.13], [0, 0.27, 0.14]].map(([a, b, c]) => new THREE.Vector3(a, b, c)))
  return [
    mesh(bowl, tint(CLAY), x, tall, deep * 0.56), mesh(new THREE.TubeGeometry(tap, 14, 0.017, 7), tint(IRON), x, tall, 0.09),
    mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 10), tint(IRON), x, tall + 0.03, 0.09), mesh(box(0.02, 0.02, 0.14, 0.008, 1), tint(IRON), x, tall + 0.24, 0.02),
  ]
}
function pans(x: number, tint: RoomPaints['tint']) {
  const y = 1.92, out = 0.11, iron = tint(IRON), all: THREE.Object3D[] = [mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.12, 7).rotateZ(Math.PI / 2), iron, x, y, out)]
  for (const s of [-1, 1]) all.push(mesh(box(0.025, 0.025, out + 0.03, 0.008, 1), iron, x + s * 0.48, y, out / 2), mesh(new THREE.SphereGeometry(0.02, 8, 6), iron, x + s * 0.56, y, out))
  ;([[-0.32, 0.15, 0], [0.02, 0.125, 1], [0.32, 0.1, 0]] as const).forEach(([dx, size, c], i) => {
    const pan = lathe([[0, 0], [size * 0.86, 0], [size, 0.055], [size + 0.008, 0.06], [size - 0.012, 0.06], [size * 0.8, 0.014], [0, 0.012]], 18).rotateX(Math.PI / 2)
    const long = 0.22 + size * 0.3, hung = new THREE.Group()
    hung.add(mesh(pan, tint(COPPER[c]), 0, -long - size, -0.03), mesh(box(0.03, long, 0.014, 0.006, 1), iron, 0, -long / 2 - 0.02, 0.012), mesh(new THREE.TorusGeometry(0.022, 0.007, 5, 10), iron, 0, -0.012, 0.005))
    hung.scale.setScalar(1.18)
    hung.position.set(x + dx * 1.15, y - 0.012, out)
    hung.rotation.z = (i - 1) * 0.05
    all.push(hung)
  })
  return all
}

const HEARTH = { open: 0.86, high: 1.08, lintel: 0.21, sag: 0.02 }
function fireplace({ r, paints: { tint, plaster, bits }, size: { wide, deep }, flue, top }: Make): Piece {
  const stones = new Bits(box(1, 1, 1, 0.13, 1), bits), jamb = (wide - HEARTH.open) / 2, y0 = HEARTH.high + HEARTH.lintel
  const stone = (x: number, y: number, z: number, w: number, h: number, d: number, dark = 1) => stones.add([x, y, z], [(r() - 0.5) * 0.03, (r() - 0.5) * 0.05, (r() - 0.5) * 0.03], [w, h, d], pick(r, STONE), (0.9 + r() * 0.18) * dark)
  for (const s of [-1, 1]) for (const { y, h, row } of layers(r, 0.02, HEARTH.high - 0.05, [0.17, 0.05])) {
    const tall = Math.min(h, HEARTH.high - y), wideOne = jamb * (row % 2 ? 1.04 : 0.95)
    stone(s * (wide / 2 - wideOne / 2), y + tall / 2, deep / 2, wideOne, tall * 0.98, deep * (row % 2 ? 1 : 0.96))
  }
  for (const { y, h, row } of layers(r, 0.02, HEARTH.high, [0.19, 0.04])) for (let i = 0; i < 3; i++) stone((i - 1 + (row % 2 ? 0.18 : -0.12)) * 0.31, y + h / 2, 0.12, 0.32, h * 0.97, 0.1, 0.24)
  for (let i = 0; i < 3; i++) stone((i - 1) * (wide / 3 + 0.03), 0.025, deep + 0.1, wide / 3 + 0.02, 0.09, 0.42)
  const back = mesh(box(wide - 0.06, HEARTH.high, 0.06, 0.02, 1), tint(STONE[2]), 0, HEARTH.high / 2, 0.035)
  const under = mesh(box(HEARTH.open + 0.04, 0.05, deep - 0.05, 0.02, 1), tint('#6d625c'), 0, 0.03, deep / 2)
  const lintel = mesh(box(wide + 0.14, HEARTH.lintel, deep + 0.07, 0.055, 2), tint(DARK), 0, HEARTH.high + HEARTH.lintel / 2, deep / 2 + 0.01)
  lintel.rotation.z = HEARTH.sag
  const dogs = [-1, 1].flatMap((s) => [mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.3, 7), tint(IRON), s * 0.25, 0.2, deep * 0.78), mesh(new THREE.SphereGeometry(0.034, 10, 7), tint(IRON), s * 0.25, 0.37, deep * 0.78), mesh(box(0.03, 0.03, deep * 0.6, 0.01, 1), tint(IRON), s * 0.25, 0.1, deep * 0.5)])
  const stand = [stones.build(), back, under, lintel, ...dogs]
  return { stand, hang: [mesh(breast(wide, deep, y0, top, flue), plaster)], fire: new THREE.Vector3(0, 0.06, deep * 0.52) }
}

function breast(wide: number, deep: number, from: number, top: number, flue: THREE.Vector3 | null) {
  const end = flue ?? new THREE.Vector3(0, top, 0.3), turn = new THREE.Vector3(end.x * 0.25, from + (end.y - from) * 0.42, THREE.MathUtils.lerp(deep * 0.42, end.z, 0.25))
  const rings = [
    { x: 0, y: from - 0.02, z: deep * 0.49, w: wide * 0.96, d: deep * 0.98 }, { x: 0, y: from + 0.12, z: deep * 0.48, w: wide * 0.93, d: deep * 0.95 },
    { x: end.x * 0.08, y: THREE.MathUtils.lerp(from, turn.y, 0.6), z: deep * 0.45, w: wide * 0.68, d: deep * 0.88 }, { x: turn.x, y: turn.y, z: turn.z, w: 0.84, d: 0.56 },
    { x: THREE.MathUtils.lerp(turn.x, end.x, 0.55), y: THREE.MathUtils.lerp(turn.y, end.y, 0.5), z: THREE.MathUtils.lerp(turn.z, end.z, 0.55), w: 0.78, d: 0.62 }, { x: end.x, y: end.y, z: end.z, w: 0.76, d: 0.7 },
  ]
  return loft(rings)
}
function loft(rings: { x: number; y: number; z: number; w: number; d: number }[]) {
  const pos: number[] = [], idx: number[] = [], sides = 20, soft = 5
  for (const { x, y, z, w, d } of rings) for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), far = Math.pow(Math.abs(c) ** soft + Math.abs(s) ** soft, -1 / soft)
    pos.push(x + (c * far * w) / 2, y, z + (s * far * d) / 2)
  }
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < sides; i++) {
    const a = k * sides + i, b = k * sides + ((i + 1) % sides)
    idx.push(a, a + sides, b, b, a + sides, b + sides)
  }
  const last = (rings.length - 1) * sides
  for (let i = 1; i < sides - 1; i++) idx.push(last, last + i + 1, last + i)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export const DRAWN: Record<keyof typeof SIZES, (m: Make) => Piece> = { stool, nightstand, pegs, picture, table, bed, worktop, fireplace }
