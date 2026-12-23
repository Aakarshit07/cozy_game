import * as THREE from 'three'
import { misty } from '../world/mist'

/** How a surface behaves. `weave` shows threads, or strands of hair when negative; `fuzz` lights the edges like wool. */
export type Finish = { weave?: number; fuzz?: number; move?: 'cape' | 'tail' | 'skirt'; /** Which layer of skirts this is, counting outwards from 0. */ layer?: number; /** How strongly each point moves. */ sway?: (p: THREE.Vector3) => number }
export const LINEN: Finish = { weave: 0.05 }, TWILL: Finish = { weave: 0.04 }, KNIT: Finish = { weave: 0.05, fuzz: 0.5 }, LEATHER: Finish = { fuzz: 0.2 }
export const SOLE: Finish = { fuzz: 0.1 }, SKIN: Finish = { fuzz: 0.15 }, HAIR: Finish = { weave: -0.3, fuzz: 0.4 }, METAL: Finish = { fuzz: 0.2 }, FLAT: Finish = { fuzz: 0 }
const MOVES = { cape: 1, tail: 2, skirt: 3 }

/** What the cloth reacts to: how fast we go, and how far each leg and arm has swung, as [left, right]. */
export type Sway = { go: { value: number }; /** How far the wearer is lit for show, 0 to 1: a soft neutral light, with no mist or lamps. */ show: { value: number }; legs: { readonly value: THREE.Vector2 }; arms: { readonly value: THREE.Vector2 } }

/** One material for skin, cloth and leather alike, so each moving part of the character is a single draw.
 *  The brushwork travels with the character, and soft edges catch the light like wool. */
export function clothMaterial(sway: Sway) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.userData.plain = true
  misty(m, /* glsl */ `
    vLocal = position; vCloth = aCloth.xy;
    float side = smoothstep(-.1,.1,position.x), amount = aCloth.w;
    if (aCloth.z > 2.5) { // a skirt gives way to whichever leg pushes it
      float swing = mix(uLegs.x,uLegs.y,side), reach = -sin(swing)*max(0.,.62-position.y), front = smoothstep(-.1,.1,position.z);
      float push = mix(min(reach,0.),max(reach,0.),front)*.85*amount;
      transformed.z += push - amount*(uGo*.03+sin(uTime*2.3+position.x*9.)*.008*(.3+uGo));
      transformed.y += abs(push)*.22;
      transformed.x *= 1.+.13*amount*smoothstep(.15,.9,abs(swing));
      float sit = smoothstep(.65,1.25,-swing)*smoothstep(-.17,.02,position.z)*smoothstep(.69,.55,position.y); // in a deep bend it lies along the thigh
      float far = (.62-position.y)*(1.+(.18+.72*smoothstep(.5,.37,position.y))*sit), over = sit*max(0.,far-.35); // and a long one falls over the knee
      vec2 thigh = vec2(over-far, position.z*mix(1.,.44,sit)-over);
      transformed.yz = mix(transformed.yz, vec2(.62+thigh.x*cos(swing)-thigh.y*sin(swing), thigh.x*sin(swing)+thigh.y*cos(swing)), sit);
      for (int i = 0; i < 2; i++) { // and never lets a thigh through: outer layers keep a little further off
        float turn = i == 0 ? uLegs.x : uLegs.y;
        vec3 bone = vec3(0.,-cos(turn),-sin(turn)), from = transformed-vec3(i == 0 ? -.085 : .085,.62,0.);
        vec3 off = from-bone*clamp(dot(from,bone),0.,.3);
        float near = length(off);
        transformed += off/max(near,.001)*max(0.,.1+(aCloth.z-3.)*.12-near)*smoothstep(.78,.69,position.y);
      }
    } else if (aCloth.z > 1.5) { // the hanging end of a scarf
      transformed.z -= amount*amount*(uGo*.13+sin(uTime*3.1-amount*2.)*.02*(.3+uGo));
      transformed.x += sin(uTime*2.2-amount*3.)*.02*amount*uGo;
    } else if (aCloth.z > .5) { // a cape streams behind, and drapes over a raised arm
      transformed.z -= amount*(uGo*.2+(sin(uTime*2.6+position.x*8.)*.022+sin(uTime*5.1+position.x*14.)*.012)*(.35+uGo));
      transformed.y += amount*uGo*.05;
      transformed.x *= 1.+uGo*.16*smoothstep(1.12,.85,position.y);
      float lift = min(0.,mix(uArms.x,uArms.y,side)+.12)*.8*smoothstep(.03,.15,abs(position.x))*smoothstep(-.06,.1,position.z)*smoothstep(1.17,1.02,position.y);
      vec2 arm = transformed.yz-vec2(1.12,0.);
      transformed.yz = vec2(1.12,0.)+vec2(arm.x*cos(lift)-arm.y*sin(lift), arm.x*sin(lift)+arm.y*cos(lift));
    }`, 'attribute vec4 aCloth; varying vec3 vLocal; varying vec2 vCloth; uniform float uGo; uniform vec2 uLegs, uArms;')
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    Object.assign(s.uniforms, { uGo: sway.go, uShow: sway.show, uLegs: sway.legs, uArms: sway.arms })
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vLocal; varying vec2 vCloth; uniform float uShow;
        float ch(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float cn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
          return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <lights_lambert_fragment>', /* glsl */ `
        float brush = cn(vLocal*vec3(13.,6.,13.)+20.)*.6+cn(vLocal*31.+20.)*.4-.5;
        float turn = atan(vLocal.x,vLocal.z);
        float thread = vCloth.x < 0. ? .5-cn(vec3(abs(turn)*15.,vLocal.y*5.,3.)) : sin(vLocal.y*420.)*sin(turn*70.);
        float edge = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
        diffuseColor.rgb *= (1.+brush*.6+thread*vCloth.x)*mix(vec3(1.),vec3(1.06,1.,.92),brush+.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.5+.04, edge*vCloth.y);
        #include <lights_lambert_fragment>`)
      .replace('gl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp);', /* glsl */ `
        float key = dot(normal,normalize(vec3(-.5,.6,.65)))*.5+.5; // one big window, up and to the left of the camera
        gl_FragColor.rgb = mix(applyMist(gl_FragColor.rgb, vWp), diffuseColor.rgb*mix(vec3(.3,.31,.34),vec3(1.2,1.18,1.13),key*key), uShow);`)
  }
  m.customProgramCacheKey = () => 'cloth'
  return m
}

/** Colour by angle around (0 is the front) and by how far along the shape, 0 to 1. */
export type Paint = string | ((a: number, t: number) => string)
type Part = { g: THREE.BufferGeometry; paint: Paint; finish: Finish; at: THREE.Matrix4 }
type Triple = [number, number, number]

/** Collects the shapes that move together, then sews them into one. */
export class Bolt {
  private parts: Part[] = []
  private from: THREE.Vector3
  /** `from` is where the group hangs, for shapes that are described from its parent. */
  constructor(from: Triple = [0, 0, 0]) { this.from = new THREE.Vector3(...from) }
  add(g: THREE.BufferGeometry, paint: Paint, finish: Finish = {}, p: Triple = [0, 0, 0], r: Triple = [0, 0, 0]) {
    this.parts.push({ g, paint, finish, at: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(p[0] - this.from.x, p[1] - this.from.y, p[2] - this.from.z) })
  }
  sew() {
    const count = this.parts.reduce((n, p) => n + p.g.attributes.position.count, 0)
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), cloth = new Float32Array(count * 4)
    const idx: number[] = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(), colors = new Map<string, THREE.Color>()
    let o = 0
    for (const { g, paint, finish, at } of this.parts) {
      const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv
      const { weave = 0, fuzz = 0.3 } = finish, move = (finish.move ? MOVES[finish.move] : 0) + (finish.layer ?? 0) / 10
      nm.getNormalMatrix(at)
      for (let i = 0; i < P.count; i++) {
        const k = o + i
        v.fromBufferAttribute(P, i).applyMatrix4(at).toArray(pos, k * 3)
        cloth[k * 4] = weave
        cloth[k * 4 + 1] = fuzz
        cloth[k * 4 + 2] = move
        cloth[k * 4 + 3] = finish.sway?.(v) ?? 0
        v.fromBufferAttribute(N, i).applyNormalMatrix(nm).toArray(nor, k * 3)
        const name = typeof paint === 'string' ? paint : paint(uv.getX(i), uv.getY(i))
        if (!colors.has(name)) colors.set(name, new THREE.Color(name))
        colors.get(name)!.toArray(col, k * 3)
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o)
      else for (let i = 0; i < P.count; i++) idx.push(i + o)
      o += P.count
      g.dispose()
    }
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    out.setAttribute('color', new THREE.BufferAttribute(col, 3))
    out.setAttribute('aCloth', new THREE.BufferAttribute(cloth, 4))
    out.setIndex(idx)
    return out
  }
}

export type Ring = [y: number, rx: number, rz: number, dz?: number]
export type Shape = (p: THREE.Vector3, a: number, t: number) => void
/** Skins a grid of points. `at` gets the way around and along, each 0 to 1. */
export function skinned(cols: number, rows: number, closed: boolean, at: (u: number, t: number, v: THREE.Vector3) => void, flip = false) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], v = new THREE.Vector3(), wide = closed ? cols : cols + 1
  for (let j = 0; j <= rows; j++) for (let k = 0; k < wide; k++) {
    at(k / cols, j / rows, v)
    pos.push(v.x, v.y, v.z)
    uv.push((k / cols) * Math.PI * 2, j / rows)
    if (j < rows && k < cols) {
      const q = j * wide + k, n = j * wide + ((k + 1) % wide)
      if (flip) idx.push(q + wide, q, n, q + wide, n, n + wide)
      else idx.push(q, q + wide, n, n, q + wide, n + wide)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const at = (rings: Ring[], k: number, i: number) => rings[Math.min(rings.length - 1, Math.max(0, i))][k] ?? 0
/** A smooth value between the rings (Catmull-Rom). */
function smooth(rings: Ring[], k: number, i: number, f: number) {
  const a = at(rings, k, i - 1), b = at(rings, k, i), c = at(rings, k, i + 1), d = at(rings, k, i + 2)
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}
/** Skins a shape over a stack of ovals. `shape` can push points about, for folds and ragged hems. `gap` leaves it open at the front by that angle each side; a negative one leaves only a panel there. */
export function loft(rings: Ring[], shape?: Shape, sides = 40, steps = 4, gap?: (t: number) => number) {
  return skinned(sides, (rings.length - 1) * steps, !gap, (u, t, v) => {
    const j = t * (rings.length - 1), i = Math.min(rings.length - 2, Math.floor(j + 1e-6)), f = j - i, g = gap?.(t) ?? 0
    const a = g < 0 ? g - u * g * 2 : g + u * (Math.PI * 2 - g * 2)
    v.set(Math.sin(a) * Math.max(0.001, smooth(rings, 1, i, f)), smooth(rings, 0, i, f), Math.cos(a) * Math.max(0.001, smooth(rings, 2, i, f)) + smooth(rings, 3, i, f))
    shape?.(v, a, t)
  }, rings[0][0] < rings[rings.length - 1][0]) // rings may be listed either way; keep the outside facing out
}
export const ball = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 20, 14).scale(x, y, z)
export type P3 = [number, number, number]
const curve = (points: P3[], closed = false) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed)
export const cord = (points: P3[], r: number, closed = false, n = points.length * 5) => new THREE.TubeGeometry(curve(points, closed), n, r, 7, closed)
const taper = (t: number) => Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * t))
/** A flat strip along a path, for locks of hair, ribbons and straps. It lies against whatever is at `from`. */
export function lock(points: P3[], width: number, thick: number, shape: (t: number) => number = taper, from: P3 = [0, 0, 0], rows = 9) {
  const c = curve(points), p = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), o = new THREE.Vector3(...from)
  return skinned(8, rows, true, (u, t, v) => {
    c.getPoint(t, p)
    c.getTangent(t, T)
    S.crossVectors(T, O.copy(p).sub(o)).normalize()
    O.crossVectors(S, T)
    const a = u * Math.PI * 2, k = Math.max(0.02, shape(t))
    v.copy(p).addScaledVector(S, Math.cos(a) * width * k).addScaledVector(O, Math.sin(a) * thick * k)
  })
}
const mixed = new Map<string, string>()
/** Blends two colours, each written #rrggbb. */
export function mix(a: string, b: string, k: number) {
  const key = a + b + k, known = mixed.get(key)
  if (known) return known
  const at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16)
  const c = '#' + [1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k).toString(16).padStart(2, '0')).join('')
  mixed.set(key, c)
  return c
}
/** Evenly pinched ribs, as in knitting. */
export const rib = (n: number, depth: number): Shape => (p, a) => { const w = 1 + Math.sin(a * n) * depth; p.x *= w; p.z *= w }
