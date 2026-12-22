import * as THREE from 'three'
import { misty } from '../world/mist'
import { box } from '../world/bits'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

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

/** The parts of the character that move. The wardrobe builds them, the animation poses them. */
export type Rig = {
  body: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]
  /** Pairs are [left, right] */
  legs: THREE.Group[]; shins: THREE.Group[]; arms: THREE.Group[]
  /** Optional joints; the animation uses them when they exist */
  feet?: THREE.Group[]; elbows?: THREE.Group[]
  axe: THREE.Group; scarf: THREE.Mesh
  carried: THREE.Group; logs: THREE.Mesh[]
  /** How strongly cloth streams behind, 0 to 1 */
  flow: { value: number }
}

export function makeRig(): Rig {
  const rig = { body: new THREE.Group(), head: new THREE.Group(), eyes: [], legs: [], shins: [], arms: [], axe: new THREE.Group(), carried: new THREE.Group(), logs: [], flow: go } as unknown as Rig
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
  const b = rig.body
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
  rig.scarf = add(b, tail, knitTail, 0.06, 1.23, -0.12)
  // a worn satchel on one hip
  add(b, box(0.075, 0.17, 0.21, 0.03, 3), leather, -0.235, 0.66, -0.02).rotation.z = -0.1
  add(b, box(0.026, 0.1, 0.215, 0.012), sole, -0.272, 0.7, -0.02).rotation.z = -0.1
  add(b, box(0.016, 0.03, 0.03, 0.006), brass, -0.284, 0.655, -0.02)

  const head = rig.head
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
    rig.eyes.push(add(head, ball(0.0148, 1, 1.4, 0.5), eye, s * 0.056, 0.012, 0.1475))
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
    rig.shins.push(shin)
    const arm = new THREE.Group()
    arm.position.set(s * 0.155, 1.09, 0)
    add(arm, loft([[0.0, 0.03, 0.03], [-0.09, 0.054, 0.056], [-0.2, 0.053, 0.055, 0.008], [-0.31, 0.056, 0.058, 0.022], [-0.35, 0.046, 0.048, 0.03]], (p, a, t) => { const w = 1 + Math.sin(a * 5 + t * 16) * 0.045; p.x *= w; p.z *= w; p.x += s * 0.03 * t }, 20), linen)
    add(arm, loft([[-0.33, 0.05, 0.052, 0.028], [-0.35, 0.054, 0.056, 0.03], [-0.375, 0.047, 0.05, 0.032]], undefined, 20), leather, s * 0.03)
    add(arm, ball(0.043, 0.75, 1.2, 0.95), skin, s * 0.03, -0.41, 0.04)
    add(arm, ball(0.017, 0.9, 1.7, 0.9), skin, s * 0.008, -0.4, 0.075).rotation.x = -0.4
    b.add(leg, arm)
    rig.legs.push(leg)
    rig.arms.push(arm)
  }
  const axe = rig.axe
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
  rig.arms[1].add(axe)
  const bark = cloth('#7a5a40', 0, 0.2)
  for (let i = 0; i < 4; i++) {
    const l = add(rig.carried, new THREE.CylinderGeometry(0.066, 0.07, 0.56, 9).rotateZ(Math.PI / 2 + (i % 2 ? 0.05 : -0.04)), bark, 0, 0.92 + ((i / 2) | 0) * 0.125, -0.335 - (i % 2) * 0.12)
    l.visible = false
    rig.logs.push(l)
  }
  for (const x of [-0.13, 0.13]) { // rope straps that hold the bundle on
    const loop = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new THREE.Vector3(x * (1 - Math.max(0, Math.cos(a)) * 0.25), 1.0 + Math.sin(a) * 0.19, -0.155 + Math.cos(a) * 0.385) }), true)
    add(rig.carried, new THREE.TubeGeometry(loop, 40, 0.012, 6, true), cloth('#a98c5f', 0.05, 0.3))
  }
  rig.carried.visible = false
  b.add(rig.carried)
  return rig
}
