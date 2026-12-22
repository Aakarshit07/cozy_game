import * as THREE from 'three'
import { misty } from '../world/mist'
import { box } from '../world/bits'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COTTAGE, PLAY, POND, height } from '../world/terrain'
import type { Circle } from '../world/plants'

const go = { value: 0 }
/** Cloth, leather and skin. The brushwork travels with the character, and soft edges catch the light like wool. */
function cloth(color: string, weave = 0, fuzz = 0.3, vertex = '') {
  const m = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })
  m.userData.plain = true
  misty(m, `vLocal = position;\n${vertex}`, 'varying vec3 vLocal; uniform float uGo;')
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.uniforms.uGo = go
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vLocal;
        float ch(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float cn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
          return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <lights_lambert_fragment>', /* glsl */ `
        float brush = cn(vLocal*vec3(13.,6.,13.)+20.)*.6+cn(vLocal*31.+20.)*.4-.5;
        float thread = sin(vLocal.y*420.)*sin(atan(vLocal.x,vLocal.z)*70.);
        float edge = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
        diffuseColor.rgb *= (1.+brush*.6+thread*${weave.toFixed(2)})*mix(vec3(1.),vec3(1.06,1.,.92),brush+.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.5+.04, edge*${fuzz.toFixed(2)});
        #include <lights_lambert_fragment>`)
  }
  m.customProgramCacheKey = () => `cloth${weave}${fuzz}${vertex}`
  return m
}

type Ring = [y: number, rx: number, rz: number, dz?: number]
/** Skins a shape over a stack of ovals. `shape` can push points about, for folds and ragged hems. */
function loft(rings: Ring[], shape?: (p: THREE.Vector3, a: number, t: number) => void, sides = 40, steps = 4) {
  const pos: number[] = [], idx: number[] = [], v = new THREE.Vector3(), rows = (rings.length - 1) * steps
  const at = (k: number, i: number) => rings[Math.min(rings.length - 1, Math.max(0, i))][k] ?? 0
  const smooth = (k: number, i: number, f: number) => { // Catmull-Rom between the rings
    const a = at(k, i - 1), b = at(k, i), c = at(k, i + 1), d = at(k, i + 2)
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
  }
  for (let j = 0; j <= rows; j++) {
    const i = Math.min(rings.length - 2, (j / steps) | 0), f = j / steps - i
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2
      v.set(Math.sin(a) * Math.max(0.001, smooth(1, i, f)), smooth(0, i, f), Math.cos(a) * Math.max(0.001, smooth(2, i, f)) + smooth(3, i, f))
      shape?.(v, a, j / rows)
      pos.push(v.x, v.y, v.z)
      if (j < rows) { const n = j * sides + ((k + 1) % sides), q = j * sides + k; idx.push(q, q + sides, n, n, q + sides, n + sides) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  // rings may be listed downwards or upwards; keep the outside facing out
  if (rings[0][0] < rings[rings.length - 1][0]) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const ball = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 20, 14).scale(x, y, z)

export class Player {
  group = new THREE.Group()
  pos = this.group.position
  speed = 0
  /** >0 while an axe swing plays */
  swing = 0
  stride = 0
  /** true while the player is pushing against the edge of the mist */
  atEdge = false
  private body = new THREE.Group()
  private legs: THREE.Group[] = []
  private arms: THREE.Group[] = []
  private shins: THREE.Group[] = []
  private axe = new THREE.Group()
  private logs: THREE.Mesh[] = []
  private scarf: THREE.Mesh
  private carried = new THREE.Group()
  private heading = 2.6
  private eyes: THREE.Mesh[] = []
  private head = new THREE.Group()

  constructor() {
    const skin = cloth('#ebbd98', 0, 0.15), linen = cloth('#c9b68f', 0.05), wool = cloth('#a4604a', 0.05, 0.5, /* glsl */ `
      float k = smoothstep(1.12,.6,position.y)*smoothstep(.04,-.2,position.z);
      transformed.z -= k*(uGo*.2+(sin(uTime*2.6+position.x*8.)*.022+sin(uTime*5.1+position.x*14.)*.012)*(.35+uGo));
      transformed.y += k*uGo*.05;
      transformed.x *= 1.+uGo*.16*smoothstep(1.12,.85,position.y);`)
    const knitTail = cloth('#b9934f', 0.05, 0.5, /* glsl */ `
      float hang = -position.y/.36;
      transformed.z -= hang*hang*(uGo*.13+sin(uTime*3.1-hang*2.)*.02*(.3+uGo));
      transformed.x += sin(uTime*2.2-hang*3.)*.02*hang*uGo;`)
    const trousers = cloth('#6f6a5e', 0.04), leather = cloth('#6a4c35', 0, 0.2), sole = cloth('#46352a', 0, 0.1), hair = cloth('#6b4630', 0, 0.4)
    const knit = cloth('#b9934f', 0.05, 0.5), metal = cloth('#a9adab', 0, 0.2), brass = cloth('#c7a25c', 0, 0.2)
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m)
      o.position.set(x, y, z)
      o.castShadow = o.receiveShadow = true
      p.add(o)
      return o
    }
    const b = this.body
    // a linen tunic gathered by a belt, falling in loose folds
    add(b, loft([[1.2, 0.07, 0.065], [1.13, 0.15, 0.105], [0.98, 0.172, 0.13], [0.8, 0.152, 0.122], [0.66, 0.192, 0.162], [0.5, 0.222, 0.192]], (p, a, t) => {
      const f = Math.max(0, t - 0.55) * 2.2, w = 1 + f * (Math.sin(a * 9 + 1) * 0.055 + Math.sin(a * 5) * 0.035)
      p.x *= w
      p.z *= w
      p.y += f * Math.sin(a * 3 + 1) * 0.012
    }), linen)
    add(b, loft([[0.835, 0.158, 0.128], [0.81, 0.168, 0.138], [0.785, 0.166, 0.136]]), leather)
    add(b, box(0.055, 0.05, 0.016, 0.01), brass, 0, 0.81, 0.14)
    // a short wool mantle, longer down the back, that swings with each step
    add(b, loft([[1.225, 0.082, 0.078, -0.005], [1.175, 0.175, 0.125], [1.1, 0.25, 0.172], [0.97, 0.285, 0.212], [0.84, 0.305, 0.24]], (p, a, t) => {
      const back = Math.pow((1 - Math.cos(a)) / 2, 1.7), drop = t * t
      p.y -= drop * back * 0.26 - drop * (1 - back) * 0.05
      const w = 1 + Math.pow(t, 1.4) * (Math.sin(a * 9 + 0.6 + t * 0.8) * 0.062 + Math.sin(a * 5 + 2) * 0.035) + drop * back * 0.06
      p.x *= w
      p.z *= w
      p.y += drop * Math.sin(a * 7) * 0.008
    }, 64, 5), wool)
    // a thick scarf, wound twice, with one end hanging behind
    for (const [y, r, tilt, z] of [[1.215, 0.105, 0.16, 0.006], [1.255, 0.096, -0.1, -0.004]]) {
      const g = new THREE.TorusGeometry(r, 0.043, 10, 36).rotateX(Math.PI / 2 + tilt), q = g.attributes.position
      for (let i = 0; i < q.count; i++) {
        const a = Math.atan2(q.getX(i), q.getZ(i)), w = 1 + Math.sin(a * 7 + y * 40) * 0.035
        q.setXYZ(i, q.getX(i) * w, q.getY(i) + Math.sin(a * 4) * 0.007, q.getZ(i) * w)
      }
      g.computeVertexNormals()
      add(b, g, knit, 0, y, z)
    }
    const tail = new THREE.BoxGeometry(0.1, 0.36, 0.022, 3, 8, 1).translate(0, -0.17, 0), tq = tail.attributes.position
    for (let i = 0; i < tq.count; i++) tq.setX(i, tq.getX(i) * (0.75 - tq.getY(i) * 0.9) + Math.sin(tq.getY(i) * 11) * 0.012)
    tail.computeVertexNormals()
    this.scarf = add(b, tail, knitTail, 0.06, 1.23, -0.12)
    // a worn satchel on one hip
    add(b, box(0.075, 0.17, 0.21, 0.03, 3), leather, -0.235, 0.66, -0.02).rotation.z = -0.1
    add(b, box(0.026, 0.1, 0.215, 0.012), sole, -0.272, 0.7, -0.02).rotation.z = -0.1
    add(b, box(0.016, 0.03, 0.03, 0.006), brass, -0.284, 0.655, -0.02)

    const head = this.head
    head.position.y = 1.44
    b.add(head)
    const face = ball(0.158, 1, 1.08, 1), fq = face.attributes.position
    for (let i = 0; i < fq.count; i++) { // softer jaw and chin
      const y = fq.getY(i), k = y < 0 ? 1 + y * 1.25 : 1
      fq.setXYZ(i, fq.getX(i) * k, y, fq.getZ(i) * (y < 0 ? 1 + y * 0.6 : 1))
    }
    face.computeVertexNormals()
    add(head, face, skin)
    add(head, new THREE.CylinderGeometry(0.055, 0.065, 0.14, 14), skin, 0, -0.17, -0.01)
    add(head, ball(0.015, 0.95, 0.9, 0.9), skin, 0, -0.02, 0.155)
    add(head, new THREE.TorusGeometry(0.026, 0.0034, 6, 16, 2.1).rotateZ(-Math.PI / 2 - 1.05), cloth('#8a4a3c', 0, 0), 0, -0.05, 0.1465).rotation.x = 0.12
    // hair: a soft mass with separate locks escaping from under the hat
    const locks: THREE.BufferGeometry[] = [ball(0.166, 1.02, 1, 0.92).translate(0, 0.012, -0.028)]
    for (let i = 0; i < 17; i++) {
      const a = 0.85 + (i / 16) * (Math.PI * 2 - 1.7), long = 0.17 + ((i * 7) % 5) * 0.016 + 0.07 * (1 - Math.cos(a)) * 0.5
      const g = new THREE.ConeGeometry(0.062, long, 9, 5).scale(1, 1, 0.55).rotateX(Math.PI).translate(0, -long / 2, 0), q = g.attributes.position
      for (let k = 0; k < q.count; k++) { const t = -q.getY(k) / long; q.setZ(k, q.getZ(k) + Math.sin(t * 2.6) * 0.026); q.setX(k, q.getX(k) + Math.sin(t * 3 + i) * 0.014) }
      g.rotateY(a).translate(Math.sin(a) * 0.128, 0.085, Math.cos(a) * 0.12 - 0.012)
      g.computeVertexNormals()
      locks.push(g)
    }
    add(head, mergeGeometries(locks), hair)
    for (const [x, tilt] of [[-0.085, 0.5], [-0.035, 0.25], [0.05, -0.45], [0.095, -0.6]]) add(head, ball(0.05, 0.75, 0.6, 0.35), hair, x, 0.078, 0.138 - Math.abs(x) * 0.35).rotation.set(-0.3, x * 4, tilt)
    // a slouchy ribbed hat
    const rib = (depth: number) => (p: THREE.Vector3, a: number, t: number) => { const w = 1 + Math.sin(a * 24) * depth * Math.min(1, (1 - t) * 3 + 0.3); p.x *= w; p.z *= w }
    const hat = new THREE.Group()
    hat.position.set(0, 0.066, -0.012)
    hat.rotation.x = -0.2
    head.add(hat)
    add(hat, loft([[-0.02, 0.176, 0.174], [0.005, 0.187, 0.185], [0.05, 0.186, 0.184], [0.066, 0.172, 0.17]], rib(0.022), 96, 3), knit)
    add(hat, loft([[0.045, 0.174, 0.172], [0.12, 0.166, 0.17, -0.012], [0.178, 0.116, 0.128, -0.045], [0.198, 0.05, 0.06, -0.08], [0.196, 0.001, 0.001, -0.092]], rib(0.014), 96, 4), knit)

    const eye = cloth('#30231d', 0, 0), blush = cloth('#e3a288', 0, 0.1)
    for (const s of [-1, 1]) {
      this.eyes.push(add(head, ball(0.0148, 1, 1.4, 0.5), eye, s * 0.056, 0.012, 0.1475))
      add(head, ball(0.021, 1, 0.2, 0.3), hair, s * 0.058, 0.054, 0.144).rotation.z = -s * 0.02
      add(head, ball(0.026, 1, 0.6, 0.12), blush, s * 0.086, -0.036, 0.1195).rotation.y = s * 0.6
      const leg = new THREE.Group()
      leg.position.set(s * 0.085, 0.62, 0)
      const crease = (p: THREE.Vector3, a: number, t: number) => { const w = 1 + Math.sin(a * 6 + t * 9) * 0.03; p.x *= w; p.z *= w }
      add(leg, loft([[0.02, 0.088, 0.09], [-0.15, 0.081, 0.085], [-0.27, 0.073, 0.077], [-0.315, 0.06, 0.064], [-0.335, 0.02, 0.02]], crease, 20), trousers)
      const shin = new THREE.Group()
      shin.position.y = -0.28
      add(shin, loft([[0.03, 0.03, 0.03], [0.01, 0.066, 0.068], [-0.05, 0.071, 0.075], [-0.09, 0.074, 0.078], [-0.13, 0.06, 0.064]], crease, 20), trousers)
      add(shin, loft([[-0.07, 0.074, 0.078], [-0.09, 0.081, 0.085], [-0.12, 0.07, 0.074], [-0.22, 0.062, 0.072, 0.006], [-0.27, 0.066, 0.095, 0.03], [-0.32, 0.068, 0.115, 0.045]], undefined, 24), leather)
      add(shin, ball(0.066, 1, 0.62, 1.15), leather, 0, -0.285, 0.09)
      add(shin, box(0.14, 0.03, 0.27, 0.014, 2), sole, 0, -0.323, 0.045)
      leg.add(shin)
      this.shins.push(shin)
      const arm = new THREE.Group()
      arm.position.set(s * 0.155, 1.09, 0)
      add(arm, loft([[0.0, 0.03, 0.03], [-0.09, 0.054, 0.056], [-0.2, 0.053, 0.055, 0.008], [-0.31, 0.056, 0.058, 0.022], [-0.35, 0.046, 0.048, 0.03]], (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 16) * 0.045; p.x *= w; p.z *= w; p.x += s * 0.03 * t }, 20), linen)
      add(arm, loft([[-0.33, 0.05, 0.052, 0.028], [-0.35, 0.054, 0.056, 0.03], [-0.375, 0.047, 0.05, 0.032]], undefined, 20), leather, s * 0.03)
      add(arm, ball(0.043, 0.75, 1.2, 0.95), skin, s * 0.03, -0.41, 0.04)
      add(arm, ball(0.017, 0.9, 1.7, 0.9), skin, s * 0.008, -0.4, 0.075).rotation.x = -0.4
      b.add(leg, arm)
      this.legs.push(leg)
      this.arms.push(arm)
    }
    const axe = this.axe
    add(axe, new THREE.CylinderGeometry(0.014, 0.018, 0.66, 8), leather)
    const edge = new THREE.Shape()
    edge.moveTo(0, -0.028)
    edge.quadraticCurveTo(0.06, -0.03, 0.115, -0.085)
    edge.quadraticCurveTo(0.145, 0, 0.115, 0.06)
    edge.quadraticCurveTo(0.06, 0.03, 0, 0.03)
    add(axe, new THREE.ExtrudeGeometry(edge, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, curveSegments: 8 }).translate(0, 0, -0.006).rotateY(-Math.PI / 2), metal, 0, 0.27, 0.02)
    add(axe, box(0.034, 0.06, 0.06, 0.01), metal, 0, 0.27, 0)
    axe.position.set(0.03, -0.42, 0.16)
    axe.rotation.x = 1.35
    this.arms[1].add(axe)
    const bark = cloth('#7a5a40', 0, 0.2)
    for (let i = 0; i < 4; i++) {
      const l = add(this.carried, new THREE.CylinderGeometry(0.066, 0.07, 0.56, 9).rotateZ(Math.PI / 2 + (i % 2 ? 0.05 : -0.04)), bark, 0, 0.92 + ((i / 2) | 0) * 0.125, -0.335 - (i % 2) * 0.12)
      l.visible = false
      this.logs.push(l)
    }
    for (const x of [-0.13, 0.13]) { // rope straps that hold the bundle on
      const loop = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new THREE.Vector3(x * (1 - Math.max(0, Math.cos(a)) * 0.25), 1.0 + Math.sin(a) * 0.19, -0.155 + Math.cos(a) * 0.385) }), true)
      add(this.carried, new THREE.TubeGeometry(loop, 40, 0.012, 6, true), cloth('#a98c5f', 0.05, 0.3))
    }
    this.carried.visible = false
    b.add(this.carried)
    this.group.add(b)
    this.pos.set(1.5, 0, 12)
    this.pos.y = height(this.pos.x, this.pos.z)
  }

  carry(n: number) {
    this.logs.forEach((l, i) => (l.visible = i < n))
    this.carried.visible = n > 0
  }
  face(x: number, z: number) {
    this.heading = Math.atan2(x - this.pos.x, z - this.pos.z)
  }

  /** dir is in world space, already turned to match the camera. Returns true on a footfall. */
  update(dt: number, time: number, dir: THREE.Vector3, amount: number, run: boolean, solids: Circle[]) {
    const want = amount * (run ? 6.2 : 3.6)
    this.speed += (want - this.speed) * Math.min(1, dt * 9)
    if (amount > 0.05) this.heading = Math.atan2(dir.x, dir.z)
    let turn = this.heading - this.group.rotation.y
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    this.group.rotation.y += turn * Math.min(1, dt * 11)

    const nx = this.pos.x + Math.sin(this.group.rotation.y) * this.speed * dt
    const nz = this.pos.z + Math.cos(this.group.rotation.y) * this.speed * dt
    this.pos.x = nx
    this.pos.z = nz
    for (const c of solids) this.pushOut(c.x, c.z, c.r + 0.3)
    this.pushOut(POND.x, POND.z, POND.r - 1.4)
    this.cottage()
    const ex = this.pos.x - PLAY.x, ez = this.pos.z - PLAY.z, e = Math.hypot(ex, ez)
    this.atEdge = e > PLAY.r - 0.5
    if (e > PLAY.r) {
      this.pos.x = PLAY.x + (ex / e) * PLAY.r
      this.pos.z = PLAY.z + (ez / e) * PLAY.r
    }
    this.pos.y += (height(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 16)

    for (const e of this.eyes) e.scale.y = time % 3.7 < 0.12 ? 0.1 : 1
    // walk cycle
    const before = Math.sin(this.stride)
    // running takes longer strides, not just quicker ones
    const gait = THREE.MathUtils.smoothstep(this.speed, 3.7, 6)
    this.stride += this.speed * dt * (2.7 - gait * 0.75)
    const w = Math.min(1, this.speed / 3.4), s = Math.sin(this.stride), c = Math.cos(this.stride)
    this.legs[0].rotation.x = (s * (0.55 + gait * 0.3) - 0.1 - gait * 0.12) * w
    this.legs[1].rotation.x = (-s * (0.55 + gait * 0.3) - 0.1 - gait * 0.12) * w
    // the knee folds as each leg swings through to the front
    this.shins[0].rotation.x = (0.12 + Math.max(0, -c) * (0.75 + gait * 0.75)) * w
    this.shins[1].rotation.x = (0.12 + Math.max(0, c) * (0.75 + gait * 0.75)) * w
    this.arms[0].rotation.x = Math.min(0.2, -s * (0.5 + gait * 0.35)) * w - gait * 0.25
    this.arms[1].rotation.x = Math.min(0.2, s * (0.5 + gait * 0.35)) * w - gait * 0.25
    this.axe.rotation.x = 1.35
    this.arms[0].rotation.z = -0.13
    this.arms[1].rotation.z = 0.13
    this.body.position.y = Math.abs(c) * (0.035 + gait * 0.045) * w + Math.sin(time * 2) * 0.008
    this.body.rotation.x = w * (0.05 + gait * 0.13)
    go.value = w * (0.55 + gait * 0.45) * (this.carried.visible ? 0.35 : 1)
    this.head.rotation.set(Math.sin(time * 0.7) * 0.03, Math.sin(time * 0.43) * 0.22 * (1 - w), Math.sin(time * 0.31) * 0.03)
    this.scarf.rotation.x = 0.44 + w * 0.22 + Math.sin(time * 5) * 0.1 * (0.4 + w)
    if (this.swing > 0) {
      this.swing = Math.max(0, this.swing - dt / 0.52)
      // lift, strike, hold in the wood, recover; the strike lands exactly when the hit counts (k = 0.58)
      const k = 1 - this.swing, step = THREE.MathUtils.smoothstep
      const lift = step(k, 0, 0.4), strike = step(k, 0.42, 0.58), back = step(k, 0.76, 1)
      this.arms[1].rotation.x = (-2.35 * lift + 1.25 * strike) * (1 - back)
      this.arms[0].rotation.x = (-1.7 * lift + 0.75 * strike) * (1 - back)
      this.axe.rotation.x = 1.35 + (-0.5 * lift + 1.4 * strike) * (1 - back)
      this.body.rotation.x = (-0.14 * lift + 0.36 * strike) * (1 - back)
    }
    return before * Math.sin(this.stride) < 0 && w > 0.2
  }

  private pushOut(x: number, z: number, r: number) {
    const dx = this.pos.x - x, dz = this.pos.z - z, d = Math.hypot(dx, dz)
    if (d < r && d > 0.0001) {
      this.pos.x = x + (dx / d) * r
      this.pos.z = z + (dz / d) * r
    }
  }
  private cottage() {
    const c = Math.cos(COTTAGE.turn), s = Math.sin(COTTAGE.turn)
    const dx = this.pos.x - COTTAGE.x, dz = this.pos.z - COTTAGE.z
    let lx = dx * c - dz * s, lz = dx * s + dz * c
    const hx = 3.65, hz = 2.8
    if (Math.abs(lx) > hx || Math.abs(lz) > hz) return
    if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx) * hx
    else lz = Math.sign(lz) * hz
    this.pos.x = COTTAGE.x + lx * c + lz * s
    this.pos.z = COTTAGE.z - lx * s + lz * c
  }
}
