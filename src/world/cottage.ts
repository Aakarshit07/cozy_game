import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AWAKE, lambert, mist, misty, softLeaf } from './mist'
import { COTTAGE, rng } from './terrain'
import { sprigCard, sprigMaterial } from './leaves'
import { BLOCK, Bits, box, mesh, pick } from './bits'

const W = 6.4, D = 4.6, H = 3.05, RISE = 2.6
const STONES = ['#d6c08c', '#c4ae82', '#b9a9a4', '#d0b683', '#aba0aa', '#c9b592']
const TILES = ['#ab7560', '#9c6454', '#b98670', '#8f5c50', '#b07c68', '#a4705f', '#8d6a60']
const MOSS = ['#8c8f64', '#7c8560', '#9a9068']
const LEAVES = ['#5f8a50', '#739c56', '#527c54', '#87a95e']

/** A small pointed leaf, folded along its middle so it catches the light. */
export function leafGeometry() {
  const g = new THREE.BufferGeometry()
  const p = [[0, -0.1, 0], [0.075, 0.0, 0.03], [0, 0.12, 0.015], [-0.075, 0.0, 0.03]]
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], 3))
  g.computeVertexNormals()
  return g
}
/** One broad ivy leaf, creased along its middle, with a paler edge. */
export function vineLeaf() {
  const rim: [number, number][] = [[0, 0.06], [0.07, 0.085], [0.115, 0.03], [0.1, -0.04], [0.05, -0.11], [0, -0.17], [-0.05, -0.11], [-0.1, -0.04], [-0.115, 0.03], [-0.07, 0.085]]
  const pos: number[] = [], col: number[] = []
  rim.forEach(([x, y], i) => {
    const [x2, y2] = rim[(i + 1) % rim.length]
    pos.push(0, -0.03, 0, x2, -y2, Math.abs(x2) * 0.35, x, -y, Math.abs(x) * 0.35)
    col.push(0.86, 0.86, 0.86, 1.1, 1.1, 1.04, 1.1, 1.1, 1.04)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 0 ? v * 3 : i % 3 === 1 ? 0.3 : 1)), 3))
  return g
}
export function roseGeometry() {
  const cup = (r: number, h: number, z: number, turn: number) => new THREE.ConeGeometry(r, h, 9, 1, true).rotateX(-Math.PI / 2).rotateZ(turn).translate(0, 0, z)
  const g = mergeGeometries([cup(0.1, 0.07, 0.035, 0), cup(0.07, 0.07, 0.055, 0.5), cup(0.04, 0.06, 0.075, 0.9)])
  // the cups light as one open flower; the inner petals stay a touch deeper
  const n = g.attributes.normal, shade: number[] = []
  for (let i = 0; i < n.count; i++) {
    n.setXYZ(i, 0, 0.25, 0.97)
    const s = 0.8 + Math.min(1, Math.hypot(g.attributes.position.getX(i), g.attributes.position.getY(i)) / 0.1) * 0.28
    shade.push(s, s * 0.98, s * 0.98)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
  return g.scale(0.5, 0.5, 0.6)
}
export const bloomMat = () => softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), `${AWAKE}\n transformed *= .12+.88*awake;`), 'bloom')

/** Stones laid in uneven courses, each a little different. */
function wallStones(out: Bits, r: () => number, from: [number, number], to: [number, number], y0: number, y1: number, skip: (u: number, y: number) => boolean, ragged = 0) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]), a = Math.atan2(-(to[1] - from[1]), to[0] - from[0])
  for (let y = y0; y < y1;) {
    const h = 0.2 + r() * 0.08
    for (let u = -0.05; u < len;) {
      const w = 0.26 + r() * 0.3, mid = u + w / 2
      if (!skip(mid, y) && !(ragged && y > y1 - ragged && r() < 0.5))
        out.add([from[0] + ((to[0] - from[0]) * mid) / len, y + h / 2, from[1] + ((to[1] - from[1]) * mid) / len], [(r() - 0.5) * 0.08, a, (r() - 0.5) * 0.07], [w * 0.97, h * 0.96, 0.24 + r() * 0.08], pick(r, STONES), 0.9 + r() * 0.2)
      u += w
    }
    y += h
  }
}

export function makeCottage() {
  const g = new THREE.Group(), r = rng(77)
  const plaster = new THREE.MeshLambertMaterial({ color: '#86b0c6' }), beam = lambert({ color: '#7d5d43' }), wood = lambert({ color: '#9a7450' })
  const door = lambert({ color: '#a48260' }), iron = lambert({ color: '#4a4a4c' })
  const pane = misty(new THREE.MeshLambertMaterial({ color: '#46546e', emissive: '#ffab48', emissiveIntensity: 0 }))
  const lampGlass = misty(new THREE.MeshLambertMaterial({ color: '#f5dfae', emissive: '#ffb14e', emissiveIntensity: 0 }))
  // Old limewash: brushed unevenly, faded near the ground, and flaked away to the stone in places.
  plaster.userData.paint = /* glsl */ `
    float worn = pn(vWp*vec3(1.35,1.7,1.35)+3.)*.62+pn(vWp*5.2)*.28+pn(vWp*17.)*.1 - smoothstep(1.6,.4,vWp.y)*-.07;
    float flake = smoothstep(.665,.685,worn);
    diffuseColor.rgb *= .86+.34*pn(vec3(vWp.x*2.,vWp.y*.7,vWp.z*2.)+9.);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.35+.03, smoothstep(.63,.665,worn)*(1.-flake));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55,.42,.27)*(.75+.5*pn(vWp*vec3(4.,9.,4.))), flake);`
  misty(plaster)
  const slab = box(1, 1, 1, 0.13, 1)

  // ── walls: soft plaster over a stone base, with stone showing at the corners
  const outline = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [D / 2, H], [0, H + RISE], [-D / 2, H]].map(([a, b]) => new THREE.Vector2(a, b)))
  g.add(mesh(new THREE.ExtrudeGeometry(outline, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2).rotateY(Math.PI / 2), plaster))
  const stones = new Bits(slab, lambert({}))
  const doorAt = 0.6 + W / 2
  const atDoor = (u: number, y: number) => Math.abs(u - doorAt) < 0.86 && y < 2.2
  wallStones(stones, r, [-W / 2, D / 2], [W / 2, D / 2], 0, 0.72, atDoor, 0.3)
  wallStones(stones, r, [W / 2, D / 2], [W / 2, -D / 2], 0, 0.8, () => false, 0.3)
  wallStones(stones, r, [-W / 2, -D / 2], [-W / 2, D / 2], 0, 0.8, () => false, 0.3)
  wallStones(stones, r, [W / 2, -D / 2], [-W / 2, -D / 2], 0, 0.8, () => false, 0.3)
  for (const x of [-W / 2, W / 2]) for (const z of [-D / 2, D / 2]) for (let y = 0.1, i = 0; y < H - 0.1; i++) { // corner stones
    const h = 0.25 + r() * 0.06, long = i % 2
    stones.add([x - Math.sign(x) * (long ? 0.12 : 0), y + h / 2, z - Math.sign(z) * (long ? 0 : 0.12)], [0, (r() - 0.5) * 0.08, 0], [long ? 0.6 : 0.36, h * 0.96, long ? 0.36 : 0.6], pick(r, STONES), 0.92 + r() * 0.18)
    y += h
  }
  for (let i = 0; i < 26; i++) { // bricks peeping through worn plaster
    const cl = i % 3, x = [-0.55, 1.55, -2.9][cl] + (r() - 0.5) * 0.75, y = [2.0, 0.98, 1.0][cl] + ((r() * 3) | 0) * 0.13
    if (Math.abs(x + 2.1) < 1.15 && y > 0.75 && y < 2.2) continue
    stones.add([x, y, D / 2 + 0.015], [0, 0, (r() - 0.5) * 0.1], [0.27, 0.11, 0.07], pick(r, ['#d6c08c', '#c4ae82', '#b9a9a4']))
  }
  // arch of wedge stones around the door
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI
    stones.add([0.6 + Math.cos(a) * 0.79, 1.42 + Math.sin(a) * 0.79, D / 2 + 0.07], [0, 0, a - Math.PI / 2], [0.23, 0.29, 0.3], pick(r, STONES), 1.04)
  }
  for (const s of [-1, 1]) for (let y = 0.14, i = 0; y < 1.35; y += 0.25, i++) stones.add([0.6 + s * (0.79 + (i % 2) * 0.04), y + 0.1, D / 2 + 0.07], [0, 0, 0], [0.28 + (i % 2) * 0.08, 0.24, 0.3], pick(r, STONES), 1.02)

  // ── timber frame, a little crooked
  const post = (x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) => {
    const b = mesh(box(w, h, d, 0.04, 1), beam, x, y, z)
    b.rotation.z = tilt
    g.add(b)
  }
  for (const z of [-D / 2, D / 2]) {
    post(0, H - 0.02, z, W + 0.5, 0.2, 0.24, 0.006)
    post(-1.05, H / 2 + 0.34, z, 0.17, H - 0.72, 0.2, 0.02)
  }
  for (const x of [-W / 2, W / 2]) {
    g.add(mesh(box(0.2, 0.2, D + 0.4, 0.04, 1), beam, x, H, 0), mesh(box(0.18, RISE - 0.25, 0.2, 0.04, 1), beam, x, H + RISE / 2 - 0.1, 0))
    for (const s of [-1, 1]) {
      const b = mesh(box(0.15, 1.55, 0.15, 0.04, 1), beam, x, H + 0.72, s * 0.85)
      b.rotation.x = s * 0.72
      g.add(b)
    }
  }

  // ── roof: every tile is its own piece, with a gentle sag and a storm-torn hole
  const slope = Math.atan2(RISE, D / 2), len = Math.hypot(RISE, D / 2) + 0.55
  const tileMat = lambert({}), boards = lambert({ color: '#3b2c25' })
  tileMat.userData.seeThrough = boards.userData.seeThrough = 'eaves'
  mist.uEaves.value = H + 0.2
  const tiles = new Bits(box(1, 1, 1, 0.16, 1), tileMat)
  const cols = 29, rows = 16, tw = (W + 1.1) / cols, th = len / rows
  const sag = (x: number) => -0.11 * Math.cos((x / (W + 1)) * Math.PI)
  const torn = (c: number, row: number) => ((c - 21.4) / (3.3 + Math.sin(row * 2.1) * 0.7)) ** 2 + ((row - 7) / 4.9) ** 2 < 1
  for (const side of [1, -1]) {
    for (let row = 0; row < rows; row++) for (let c = 0; c < cols; c++) {
      if (side === 1 && torn(c, row)) continue
      const x = -(W + 1.1) / 2 + tw * (c + 0.5 + (row % 2 ? 0.22 : -0.22)), down = th * (row + 0.5)
      const lift = 0.13 + (r() - 0.5) * 0.02
      const y = H + RISE - Math.sin(slope) * down + Math.cos(slope) * lift + sag(x), z = side * (Math.cos(slope) * down + Math.sin(slope) * lift)
      const damp = Math.sin(x * 1.3 + side) + Math.sin(row * 0.55 + x * 0.6) + r() * 1.1, mossy = damp > 1.15 && r() < 0.8
      const loose = side === 1 && torn(c + 1, row) ? 0.16 : 0
      tiles.add([x, y, z], [side * (slope - 0.1), 0, (r() - 0.5) * 0.07 + loose], [tw * (0.86 + r() * 0.14), 0.05 + r() * 0.03, th * (1.35 + r() * 0.4)], mossy ? pick(r, MOSS) : pick(r, TILES), 0.86 + r() * 0.26)
    }
    const under = mesh(box(W + 0.7, 0.05, len - 0.25), boards, 0, H + RISE / 2 - 0.02, side * (D / 4 + 0.04))
    under.rotation.x = side * slope
    g.add(under)
  }
  for (let i = 0; i < 19; i++) { // ridge caps
    const x = -(W + 1.1) / 2 + ((W + 1.1) / 19) * (i + 0.5)
    tiles.add([x, H + RISE + 0.18 + sag(x), 0], [0, 0, (r() - 0.5) * 0.08], [0.43, 0.17, 0.36], pick(r, TILES), 0.95 + r() * 0.12)
  }
  for (const x of [1.45, 1.95, 2.45]) { // bare rafters in the hole
    const b = mesh(box(0.11, 0.11, 2.6, 0.03, 1), beam, x, H + RISE / 2 + 0.14, D / 4 + 0.12)
    b.rotation.x = slope
    g.add(b)
  }
  for (const s of [-1, 1]) for (const side of [-1, 1]) { // carved gable boards
    const b = mesh(box(0.1, 0.24, len + 0.1, 0.04, 1), wood, s * (W / 2 + 0.52), H + RISE / 2 - 0.02 + sag(W / 2), side * (D / 4 + 0.08))
    b.rotation.x = side * slope
    g.add(b)
  }

  // ── chimney of stacked stone with two clay pots
  const cx = -1.9, cz = -0.85
  for (let y = H + 0.9; y < H + 3.3;) {
    const h = 0.2 + r() * 0.05
    for (const [ox, oz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stones.add([cx + ox * 0.22 + (r() - 0.5) * 0.05, y + h / 2, cz + oz * 0.22 + (r() - 0.5) * 0.05], [0, (r() - 0.5) * 0.15, 0], [0.43, h * 0.97, 0.43], pick(r, STONES), 0.9 + r() * 0.2)
    y += h
  }
  g.add(mesh(box(1.12, 0.14, 1.12, 0.05), wood, cx, H + 3.36, cz))
  const clay = lambert({ color: '#c0714e' })
  for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.42, 14), clay, cx + s * 0.24, H + 3.6 - (s > 0 ? 0.05 : 0), cz))

  // ── door: planks, straps, a knocker, a step and a lantern
  const arch = (w: number, h: number, depth: number) => {
    const s = new THREE.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2, h - w / 2)
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
    s.lineTo(-w / 2, 0)
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 18 })
  }
  g.add(mesh(arch(1.28, 2.06, 0.05), beam, 0.6, 0.05, D / 2), mesh(arch(1.12, 1.96, 0.06), door, 0.6, 0.08, D / 2 + 0.05))
  const groove = lambert({ color: '#6f4e33' })
  for (const x of [-0.33, -0.11, 0.11, 0.33]) g.add(mesh(new THREE.BoxGeometry(0.018, 1.72 - Math.abs(x) * 0.4, 0.02), groove, 0.6 + x, 0.98, D / 2 + 0.135))
  for (const y of [0.5, 1.4]) g.add(mesh(box(0.8, 0.07, 0.03, 0.01), iron, 0.5, y, D / 2 + 0.145))
  g.add(mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 18), lambert({ color: '#e5b956' }), 0.98, 1, D / 2 + 0.17))
  g.add(mesh(box(1.7, 0.18, 0.72, 0.08), lambert({ color: '#b3a995' }), 0.6, 0.06, D / 2 + 0.5), mesh(box(1.0, 0.03, 0.42, 0.01), lambert({ color: '#a9695a' }), 0.6, 0.165, D / 2 + 0.52))
  const lantern = new THREE.Group()
  lantern.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 8), lampGlass), mesh(new THREE.ConeGeometry(0.13, 0.12, 8), iron, 0, 0.16, 0), mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 8), iron, 0, -0.11, 0), mesh(box(0.03, 0.03, 0.3, 0.01), iron, 0, 0.26, -0.12))
  lantern.position.set(-0.42, 1.82, D / 2 + 0.3)
  g.add(lantern)

  // ── windows: curtains, cross bars, painted shutters and full flower boxes
  const leaves = new Bits(sprigCard(0.3), sprigMaterial('ivy', 'transformed.z += sin(uTime*1.4+instanceMatrix[3].x*3.+instanceMatrix[3].y*2.)*.01;'))
  const vine = new Bits(vineLeaf(), softLeaf(misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'transformed.z += sin(uTime*1.4+instanceMatrix[3].x*3.+instanceMatrix[3].y*2.)*.015;'), 'vine'))
  const stems = new Bits(new THREE.CylinderGeometry(0.8, 1, 1, 5), lambert({})), upY = new THREE.Vector3(0, 1, 0), turnQ = new THREE.Quaternion(), turnE = new THREE.Euler(0, 0, 0, 'YXZ')
  const roses = new Bits(roseGeometry(), bloomMat())
  const blossom = ['#ec7688', '#f3a0a2', '#e2566f', '#f7c3b4']
  const lat = document.createElement('canvas')
  lat.width = lat.height = 128
  const lx = lat.getContext('2d')!
  lx.lineWidth = 6
  for (let i = -4; i <= 8; i++) { lx.moveTo(i * 25.6, 0); lx.lineTo(i * 25.6 + 100, 128); lx.moveTo(i * 25.6, 0); lx.lineTo(i * 25.6 - 100, 128) }
  lx.stroke()
  const lead = lambert({ color: '#3a3438', alphaTest: 0.4 })
  lead.alphaMap = new THREE.CanvasTexture(lat)
  lx.globalCompositeOperation = 'source-in'
  lx.fillStyle = '#fff'
  lx.fillRect(0, 0, 128, 128)
  lx.globalCompositeOperation = 'destination-over'
  lx.fillStyle = '#000'
  lx.fillRect(0, 0, 128, 128)
  const windowAt = (x: number, z: number, ry: number, broken: boolean) => {
    const w = new THREE.Group()
    w.add(mesh(box(1.14, 1.08, 0.14, 0.04, 1), beam), mesh(box(0.92, 0.86, 0.16, 0.02, 1), pane, 0, 0, 0.01))
    w.add(mesh(new THREE.PlaneGeometry(0.92, 0.86), lead, 0, 0, 0.1))
    for (const q of [0]) w.add(mesh(box(0.05, 0.86, 0.06, 0.015, 1), beam, q, 0, 0.13), mesh(box(0.92, 0.05, 0.06, 0.015, 1), beam, 0, 0.08, 0.13))
    w.add(mesh(box(1.34, 0.12, 0.28, 0.04, 1), beam, 0, 0.6, 0.07))
    for (const s of [-1, 1]) {
      const sh = new THREE.Group()
      sh.add(mesh(box(0.44, 1.02, 0.05, 0.02, 1), door))
      for (let i = 0; i < 6; i++) sh.add(mesh(box(0.34, 0.09, 0.04, 0.015, 1), door, 0, -0.38 + i * 0.152, 0.03))
      sh.position.set(s * 0.82, 0, 0.09)
      if (broken && s === 1) {
        sh.rotation.z = -0.3
        sh.position.y = -0.13
      }
      w.add(sh)
    }
    w.add(mesh(box(1.26, 0.25, 0.3, 0.04, 1), wood, 0, -0.68, 0.2))
    w.position.set(x, 1.55, z)
    w.rotation.y = ry
    w.updateMatrix()
    g.add(w)
    const n = new THREE.Vector3(), p = new THREE.Vector3()
    for (let i = 0; i < 74; i++) {
      n.set((r() - 0.5) * 1.4, 0.4 + r() * 0.6, 0.3 + r() * 0.8).normalize()
      p.set((r() - 0.5) * 1.24, -0.52 + r() * 0.2 - (r() < 0.25 ? r() * 0.3 : 0), 0.24 + r() * 0.16).applyMatrix4(w.matrix)
      n.transformDirection(w.matrix)
      if (i < 42) leaves.stick(p, n, r() * 6.28, 0.7 + r() * 0.5, pick(r, LEAVES), 0.9 + r() * 0.3)
      else roses.stick(p.addScaledVector(n, 0.05), n, r() * 6.28, 0.75 + r() * 0.5, pick(r, [...blossom, '#f6d068']))
    }
  }
  windowAt(-2.1, D / 2 + 0.03, 0, true)
  windowAt(2.3, D / 2 + 0.03, 0, false)
  windowAt(W / 2 + 0.03, 0, Math.PI / 2, false)
  windowAt(-W / 2 - 0.03, 0.2, -Math.PI / 2, false)

  // ── ivy and roses climb from the ground and wander around the openings
  const climb = (count: number, start: () => number, place: (u: number, v: number) => THREE.Vector3 | null, n: THREE.Vector3, top: number, bloom: number) => {
    for (let k = 0; k < count; k++) {
      let u = start(), v = 0, a = (r() - 0.5) * 0.5
      const reach = top * (0.55 + r() * 0.45)
      let last: THREE.Vector3 | null = null, n0 = 0
      while (v < reach) {
        a = a * 0.93 + (r() - 0.5) * 0.5
        u += Math.sin(a) * 0.075
        v += Math.cos(a) * 0.075
        const at = place(u, v)
        if (!at) { last = null; continue }
        at.addScaledVector(n, 0.03)
        if (last) {
          const d = at.clone().sub(last), l = d.length()
          turnE.setFromQuaternion(turnQ.setFromUnitVectors(upY, d.normalize()))
          const w = 0.026 * (1 - (v / reach) * 0.7), m = last.clone().lerp(at, 0.5)
          if (l < 0.3) stems.add([m.x, m.y, m.z], [turnE.x, turnE.y, turnE.z], [w, l * 1.15, w], '#7d6346')
        }
        last = at
        if (n0++ % 2 && r() < 0.25) continue
        const p = at.clone().add(new THREE.Vector3((r() - 0.5) * 0.26, (r() - 0.5) * 0.16, (r() - 0.5) * 0.26).addScaledVector(n, 0.02)).addScaledVector(n, 0.05 + r() * 0.07)
        const tilt = n.clone().add(new THREE.Vector3((r() - 0.5) * 0.7, 0.2 + r() * 0.6, (r() - 0.5) * 0.7)).normalize()
        vine.stick(p, tilt, Math.PI + (r() - 0.5) * 1.8, 0.6 + r() * 0.75, pick(r, LEAVES), 0.82 + r() * 0.36)
        if (r() < bloom * 1.5) roses.stick(p.clone().addScaledVector(n, 0.05), tilt, r() * 6, 1 + r() * 0.7, pick(r, blossom))
      }
    }
  }
  const clearOfWindow = (x: number, y: number, wx: number) => !(Math.abs(x - wx) < 0.62 && y > 0.75 && y < 2.12)
  const front = (x: number, y: number) => x < -W / 2 - 0.05 || x > W / 2 || y > H - 0.05 || atDoor(x + W / 2, y) || !clearOfWindow(x, y, -2.1) || !clearOfWindow(x, y, 2.3) ? null : new THREE.Vector3(x, y, D / 2 + 0.1)
  climb(7, () => -3.15 + r() * 0.5, front, new THREE.Vector3(0, 0, 1), 2.7, 0.035)
  climb(6, () => -0.62 + (r() - 0.5) * 0.3, front, new THREE.Vector3(0, 0, 1), 2.6, 0.1)
  climb(4, () => 1.52 + (r() - 0.5) * 0.12, front, new THREE.Vector3(0, 0, 1), 2.3, 0.1)
  // over the arch of the door
  for (let i = 0; i < 34; i++) {
    const a = r() * Math.PI * 0.95 + 0.1, rad = 0.97 + (r() - 0.5) * 0.24
    const p = new THREE.Vector3(0.6 + Math.cos(a) * rad, 1.44 + Math.sin(a) * rad, D / 2 + 0.24 + r() * 0.1), n = new THREE.Vector3((r() - 0.5) * 0.8, 0.4, 1).normalize()
    leaves.stick(p, n, r() * 6.28, 0.75 + r() * 0.6, pick(r, LEAVES), 0.85 + r() * 0.35)
    if (r() < 0.3) roses.stick(p.addScaledVector(n, 0.07), n, r() * 6, 0.9 + r() * 0.7, pick(r, blossom))
  }
  const gable = (sx: number) => (z: number, y: number) => Math.abs(z) > D / 2 || y > H + RISE * (1 - Math.abs(z) / (D / 2)) - 0.25 || (Math.abs(z) < 0.66 && y > 0.75 && y < 2.12) ? null : new THREE.Vector3(sx * (W / 2 + 0.1), y, z)
  climb(10, () => 1.9 - r() * 2.4, gable(-1), new THREE.Vector3(-1, 0, 0), 4.4, 0.02)
  climb(8, () => -1.9 + r() * 1.5, gable(1), new THREE.Vector3(1, 0, 0), 4, 0.05)
  // ivy that has reached the roof
  const roofN = new THREE.Vector3(0, Math.cos(slope), Math.sin(slope))
  climb(7, () => -3.55 + r() * 0.9, (x, v) => {
    const d = len - v
    return d < 0.4 || x < -W / 2 - 0.5 ? null : new THREE.Vector3(x, H + RISE - Math.sin(slope) * d + 0.14 + sag(x), Math.cos(slope) * d + 0.1)
  }, roofN, 2.6, 0.02)

  g.add(stones.build(BLOCK), tiles.build(BLOCK), leaves.build(), vine.build(), stems.build(), roses.build(false))

  const lamp = new THREE.PointLight('#ffb765', 0, 10, 1.5)
  lamp.position.set(0.1, 1.75, D / 2 + 1.5)
  g.add(lamp)
  g.position.set(COTTAGE.x, 0, COTTAGE.z)
  g.rotation.y = COTTAGE.turn
  g.updateMatrixWorld(true)
  return {
    group: g, lampGlass, chimney: g.localToWorld(new THREE.Vector3(cx + 0.24, H + 3.95, cz)),
    update(wake: number, night: number) {
      const warm = wake * (0.05 + night * 0.95)
      pane.emissiveIntensity = warm * 2.1
      lampGlass.emissiveIntensity = wake * night * 3
      lamp.intensity = wake * night * 15
    },
  }
}
