import * as THREE from 'three'
import { dropEmpty } from '../../engine/perf/trim.three.ts'
import { misty } from '../world/mist'
import { HEAD_Y } from './faces'
import type { Ring } from './layers'

export type { Ring }

export type Finish = { weave?: number; fuzz?: number; move?: 'cape' | 'tail' | 'skirt' | 'hair' | 'gown' | 'sash'; layer?: number; dome?: number; sway?: (p: THREE.Vector3) => number }
export const LINEN: Finish = { weave: 0.05 }, TWILL: Finish = { weave: 0.04 }, KNIT: Finish = { weave: 0.05, fuzz: 0.5 }, LEATHER: Finish = { fuzz: 0.2 }
export const SOLE: Finish = { fuzz: 0.1 }, SKIN: Finish = { fuzz: 0.15 }, HAIR: Finish = { weave: -0.3, fuzz: 0.4 }, METAL: Finish = { fuzz: 0.2 }, FLAT: Finish = { fuzz: 0 }
const MOVES = { cape: 1, tail: 2, skirt: 3, hair: 4, gown: 5, sash: 6 }

export type Sway = { go: { value: number }; show: { value: number }; legs: { readonly value: THREE.Vector2 }; joints: { readonly value: THREE.Vector3[] }; arms: { readonly value: THREE.Vector2 }; head: { readonly value: THREE.Matrix3 } }
type Extra = { key: string; uniforms: Record<string, { readonly value: unknown }>; header: string; main: string; lit?: string }

const STRANDS = `
        const float HEAD = ${HEAD_Y.toFixed(3)};
        vec3 strands(vec3 c, vec3 p, float depth) {
          vec2 way = p.xz/max(.02,length(p.xz));
          float grain = length(fwidth(way)), down = atan(length(p.xz),p.y);
          float wide = cn(vec3(way*13.,p.y*3.+5.)), thin = cn(vec3(way*34.,p.y*5.+9.)), hairs = cn(vec3(way*78.,p.y*4.+2.));
          float seen = smoothstep(.12,.4,down), near = 1.-smoothstep(.006,.02,grain), mid = 1.-smoothstep(.015,.05,grain);
          c *= 1.+(wide-.5)*.5*seen;
          c *= 1.-smoothstep(.6,.76,thin)*2.6*depth*seen*mid;
          c *= 1.+(hairs-.5)*2.4*depth*seen*near;
          float at = down-.86-(thin-.5)*.34*mid, dash = smoothstep(.09,.05,abs(at))*smoothstep(.36,.56,wide*.5+hairs*.5*near+.25*(1.-near));
          return mix(c, c*1.3+vec3(.36,.2,.1), dash*.85*smoothstep(.22,.5,abs(way.x)));
        }`

export function clothMaterial(sway: Sway, extra?: Extra) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.userData.plain = true
  misty(m, `
    vLocal = position; vCloth = aCloth.xy;
    float side = smoothstep(-.1,.1,position.x), amount = aCloth.w;
    if (aCloth.z > 4.9) {
      vec2 down = normalize((transpose(mat3(modelMatrix))*vec3(0.,-1.,0.)).zy-vec2(.3*uGo,0.));
      float fall = max(0.,WAIST.y-position.y)*1.04;
      vec4 hung = aCloth.z > 5.9 ? sashOver(position, fall, down) : gownOver(position, fall, down)*smoothstep(1.,.84,position.y);
      transformed.z -= amount*(uGo*.03+sin(uTime*2.3+position.x*9.)*.008*(.3+uGo));
      transformed.zy += hung.xy;
      for (int i = aCloth.z < 5.9 ? 0 : 1; i < 2; i++) {
        float below = smoothstep(.98,.86,position.y), outer = i == 0 ? -1. : 1.;
        transformed.x += outer*max(0.,outer*mix(uJoints[i].x,uJoints[i+2].x,smoothstep(.32,.5,fall))-.085)*smoothstep(.1,.35,fall)*(aCloth.z < 5.9 ? smoothstep(-.1,.05,position.x*outer) : 1.);
        transformed = clearOfBone(transformed, vec3(i == 0 ? -.085 : .085,HIP,0.), uJoints[i], KNEE*below);
        transformed = clearOfBone(transformed, uJoints[i], uJoints[i+2], CALF*below);
      }
      if (aCloth.z < 5.9) transformed = SEAT+(transformed-SEAT)/clamp(length((transformed-SEAT)/ROUND),.5,1.);
      vec3 lit = normal;
      lit.zy = mat2(cos(hung.z),sin(hung.z),-sin(hung.z),cos(hung.z))*normal.zy;
      vNormal = normalMatrix*lit;
    } else if (aCloth.z > 3.5) {
      float ahead = step(4.25,aCloth.z), loose = amount*smoothstep(1.2,.78,position.y), wave = sin(uTime*2.6+position.x*8.)*.02+sin(uTime*4.7+position.x*11.+position.y*5.)*.01;
      vec3 hung = position;
      float lining = step(4.15,aCloth.z)*(1.-ahead)*max(0.,1.-pow(position.x/.136,2.));
      hung.z += loose*(1.-.55*lining)*mix(-uGo*(.05+.13*loose)-wave*(.35+uGo), max(0.,wave)*.6*(.3+uGo), ahead);
      hung.y += loose*uGo*.035*(1.-ahead);
      hung.x += loose*sin(uTime*1.7+position.y*6.)*.006;
      if (aCloth.z > 4.6) {
        hung.x *= 1.+uGo*.16*smoothstep(1.12,.85,position.y);
        hung.yz = raised(hung.yz, side);
      }
      transformed = mix(vec3(0.,1.44,0.)+uHead*(position-vec3(0.,1.44,0.)), hung, amount);
      vNormal = normalMatrix*mix(uHead*normal, normal, amount);
    } else if (aCloth.z > 2.5) {
      float swing = mix(uLegs.x,uLegs.y,side), reach = -sin(swing)*clamp(.62-position.y,0.,.28), front = smoothstep(-.1,.1,position.z);
      float push = mix(min(reach,0.),max(reach,0.),front)*.85*amount;
      transformed.z += push - amount*(uGo*.03+sin(uTime*2.3+position.x*9.)*.008*(.3+uGo));
      transformed.y += abs(push)*.22;
      transformed.x *= 1.+.13*amount*smoothstep(.15,.9,abs(swing));
      float sit = smoothstep(.65,1.25,-swing)*smoothstep(-.17,.02,position.z)*smoothstep(.69,.55,position.y);
      float far = (.62-position.y)*(1.+(.18+.72*smoothstep(.5,.37,position.y))*sit), over = sit*max(0.,far-.35);
      vec2 thigh = vec2(over-far, position.z*mix(1.,.44,sit)-over);
      transformed.yz = mix(transformed.yz, vec2(.62+thigh.x*cos(swing)-thigh.y*sin(swing), thigh.x*sin(swing)+thigh.y*cos(swing)), sit);
      transformed = clearOfLegs(transformed, .1+(aCloth.z-3.)*.12, position.y);
    } else if (aCloth.z > 1.5) {
      transformed.z -= amount*amount*(uGo*.13+sin(uTime*3.1-amount*2.)*.02*(.3+uGo));
      transformed.x += sin(uTime*2.2-amount*3.)*.02*amount*uGo;
    } else if (aCloth.z > .5) {
      transformed.z -= amount*(uGo*.2+(sin(uTime*2.6+position.x*8.)*.022+sin(uTime*5.1+position.x*14.)*.012)*(.35+uGo));
      transformed.y += amount*uGo*.05;
      transformed.x *= 1.+uGo*.16*smoothstep(1.12,.85,position.y);
      transformed.yz = raised(transformed.yz, side);
    }`, `attribute vec4 aCloth; varying vec3 vLocal; varying vec2 vCloth; uniform float uGo; uniform vec2 uLegs, uArms; uniform vec3 uJoints[4]; uniform mat3 uHead;
    const vec2 WAIST = vec2(.13,.76);
    const vec3 SEAT = vec3(0.,.64,0.), ROUND = vec3(.182,.24,.15);
    const float HIP = .62, KNEE = .115, CALF = .1;
    vec3 clearOfLegs(vec3 p, float room, float rest) {
      for (int i = 0; i < 2; i++) {
        float turn = i == 0 ? uLegs.x : uLegs.y;
        vec3 bone = vec3(0.,-cos(turn),-sin(turn)), from = p-vec3(i == 0 ? -.085 : .085,HIP,0.);
        vec3 off = from-bone*clamp(dot(from,bone),0.,.3);
        float near = length(off);
        p += off/max(near,.001)*max(0.,room-near)*smoothstep(.78,.69,rest);
      }
      return p;
    }
    vec3 clearOfBone(vec3 p, vec3 a, vec3 b, float room) {
      vec3 bone = b-a, off = p-a-bone*clamp(dot(p-a,bone)/dot(bone,bone),0.,1.);
      float near = length(off);
      return p+off/max(near,.001)*max(0.,room-near);
    }
    vec3 drapedOver(vec2 from, vec2 joint, float round, float fall, vec2 down) {
      vec2 way = joint-from;
      if (length(way) < round*1.02) { way = normalize(way)*round*1.02; from = joint-way; }
      float wide = length(way), taut = sqrt(wide*wide-round*round);
      vec2 along = normalize(way*taut+vec2(-way.y,way.x)*round), away = vec2(-along.y,along.x);
      float bend = atan(along.y*down.x-along.x*down.y,dot(along,down));
      bend = bend < -1. ? bend+6.2832 : max(0.,bend);
      float a = clamp((fall-taut)/round,0.,bend), loose = max(0.,fall-taut-round*bend);
      vec2 at = fall < taut ? from+along*fall : joint+round*(away*cos(a)+along*sin(a))+loose*down-vec2(-down.y,down.x)*loose*loose*.9;
      return vec3(at, atan(along.x,-along.y)-a);
    }
    vec3 lapOver(vec2 from, vec2 knee, float fall, vec2 down) {
      vec2 thigh = normalize(knee-vec2(0.,HIP)), above = vec2(-thigh.y,thigh.x);
      return drapedOver(from+above*max(0.,KNEE-dot(from-knee,above))*smoothstep(.02,.14,knee.x), knee, KNEE, fall, down);
    }
    vec4 gownOver(vec3 p, float fall, vec2 down) {
      float wide = WAIST.x+fall*.22, facing = p.z/wide, lean = .6*max(0.,atan(down.x/max(.05,-down.y)))*smoothstep(.2,-.6,facing)*smoothstep(0.,.16,fall);
      vec2 rest = vec2(wide,p.y), under = p.zy-vec2(-WAIST.x,WAIST.y);
      vec4 sum = vec4(0.);
      float most = 0.;
      for (int i = 0; i < 2; i++) {
        vec2 knee = uJoints[i].zy, calf = mix(knee,uJoints[i+2].zy,.8);
        vec3 lap = lapOver(WAIST, knee, fall, down), heel = drapedOver(WAIST, vec2(-calf.x,calf.y), CALF, fall, vec2(-down.x,down.y));
        float beside = smoothstep(-.08,.04,i == 0 ? -p.x : p.x);
        float ahead = beside*smoothstep(-.3,.45,facing)*smoothstep(0.,.08,lap.x-wide), behind = beside*smoothstep(-.3,.45,-facing)*smoothstep(0.,.08,heel.x-wide);
        most = max(most,max(ahead,behind));
        sum += vec4(lap.xy-rest,lap.z,1.)*pow(ahead,3.)+vec4((heel.xy-rest)*vec2(-1.,1.),-heel.z,1.)*pow(behind,3.);
      }
      vec4 fallen = vec4(mat2(cos(lean),sin(lean),-sin(lean),cos(lean))*under-under,lean,0.)*(1.-most);
      return sum/max(.0001,sum.w)*most+fallen;
    }
    vec4 sashOver(vec3 p, float fall, vec2 down) {
      vec2 knee = uJoints[1].zy;
      vec3 lap = lapOver(vec2(p.z,WAIST.y), knee, fall, down);
      return vec4(lap.xy-p.zy,lap.z,1.)*smoothstep(.04,.18,knee.x);
    }
    vec2 raised(vec2 p, float side) {
      float lift = min(0.,mix(uArms.x,uArms.y,side)+.12)*.8*smoothstep(.03,.15,abs(position.x))*smoothstep(-.06,.1,position.z)*smoothstep(1.17,1.02,position.y);
      vec2 arm = p-vec2(1.12,0.);
      return vec2(1.12,0.)+vec2(arm.x*cos(lift)-arm.y*sin(lift), arm.x*sin(lift)+arm.y*cos(lift));
    }`)
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    Object.assign(s.uniforms, { uGo: sway.go, uShow: sway.show, uLegs: sway.legs, uJoints: sway.joints, uArms: sway.arms, uHead: sway.head }, extra?.uniforms)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLocal; varying vec2 vCloth; uniform float uShow;
        ${extra?.header ?? ''}
        float ch(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float cn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
          return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }
        ${STRANDS}`)
      .replace('#include <lights_lambert_fragment>', `
        float brush = cn(vLocal*vec3(13.,6.,13.)+20.)*.6+cn(vLocal*31.+20.)*.4-.5;
        float turn = atan(vLocal.x,vLocal.z);
        float thread = vCloth.x < 0. ? 0. : sin(vLocal.y*420.)*sin(turn*70.);
        float edge = pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.);
        diffuseColor.rgb *= (1.+brush*.6+thread*vCloth.x)*mix(vec3(1.),vec3(1.06,1.,.92),brush+.5);
        if (vCloth.x < 0.) diffuseColor.rgb = strands(diffuseColor.rgb, vLocal-vec3(0.,step(.55,vLocal.y)*HEAD,-.012), -vCloth.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.5+.04, edge*vCloth.y);
        ${extra?.main ?? ''}
        #include <lights_lambert_fragment>`)
      .replace('gl_FragColor.rgb = applyMist(gl_FragColor.rgb, vWp);', `
        ${extra?.lit ?? ''}
        float key = dot(normal,normalize(vec3(-.5,.6,.65)))*.5+.5;
        gl_FragColor.rgb = mix(applyMist(gl_FragColor.rgb, vWp), diffuseColor.rgb*mix(vec3(.3,.31,.34),vec3(1.2,1.18,1.13),key*key), uShow);`)
  }
  m.customProgramCacheKey = () => 'cloth' + (extra?.key ?? '')
  return m
}

export type Paint = string | ((a: number, t: number) => string)
type Part = { g: THREE.BufferGeometry; paint: Paint; finish: Finish; at: THREE.Matrix4 }
type Triple = [number, number, number]

export class Bolt {
  private parts: Part[] = []
  private from: THREE.Vector3
  private grow?: (p: THREE.Vector3) => THREE.Vector3
  constructor(from: Triple = [0, 0, 0], grow?: (p: THREE.Vector3) => THREE.Vector3) { this.from = new THREE.Vector3(...from); this.grow = grow }
  add(g: THREE.BufferGeometry, paint: Paint, finish: Finish = {}, p: Triple = [0, 0, 0], r: Triple = [0, 0, 0]) {
    this.parts.push({ g, paint, finish, at: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)).setPosition(p[0] - this.from.x, p[1] - this.from.y, p[2] - this.from.z) })
  }
  sew() {
    const count = this.parts.reduce((n, p) => n + p.g.attributes.position.count, 0)
    const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = new Float32Array(count * 3), cloth = new Float32Array(count * 4)
    const idx: number[] = [], v = new THREE.Vector3(), out = new THREE.Vector3(), nm = new THREE.Matrix3(), colors = new Map<string, THREE.Color>()
    let o = 0
    for (const { g, paint, finish, at } of this.parts) {
      const P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv
      const { weave = 0, fuzz = 0.3 } = finish, move = (finish.move ? MOVES[finish.move] : 0) + (finish.layer ?? 0) / 10
      nm.getNormalMatrix(at)
      for (let i = 0; i < P.count; i++) {
        const k = o + i
        v.fromBufferAttribute(P, i).applyMatrix4(at)
        this.grow?.(v)
        v.toArray(pos, k * 3)
        cloth[k * 4] = weave
        cloth[k * 4 + 1] = fuzz
        cloth[k * 4 + 2] = move
        cloth[k * 4 + 3] = finish.sway?.(v) ?? 0
        out.copy(v)
        v.fromBufferAttribute(N, i).applyNormalMatrix(nm)
        if (finish.dome) v.lerp(out.setZ(out.z + 0.012).normalize(), finish.dome).normalize()
        v.toArray(nor, k * 3)
        const name = typeof paint === 'string' ? paint : paint(uv.getX(i), uv.getY(i))
        if (!colors.has(name)) colors.set(name, new THREE.Color(name))
        colors.get(name)!.toArray(col, k * 3)
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o)
      else for (let i = 0; i < P.count; i++) idx.push(i + o)
      o += P.count
      g.dispose()
    }
    const sewn = new THREE.BufferGeometry()
    sewn.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    sewn.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    sewn.setAttribute('color', new THREE.BufferAttribute(col, 3))
    sewn.setAttribute('aCloth', new THREE.BufferAttribute(cloth, 4))
    sewn.setIndex(idx)
    return dropEmpty(sewn)
  }
}

export type Shape = (p: THREE.Vector3, a: number, t: number) => void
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
export function part(g: THREE.BufferGeometry, cols: number, keep: (k: number, row: number) => boolean) {
  const from = Array.from(g.index!.array).filter((_, i) => keep(Math.floor(i / 6) % cols, Math.floor(i / 6 / cols))), kept = [...new Set(from)], place = new Map(kept.map((v, i) => [v, i])), out = new THREE.BufferGeometry()
  for (const [name, { array, itemSize }] of Object.entries(g.attributes)) out.setAttribute(name, new THREE.Float32BufferAttribute(kept.flatMap((v) => Array.from(array.slice(v * itemSize, (v + 1) * itemSize))), itemSize))
  out.setIndex(from.map((v) => place.get(v)!))
  return out
}
const at = (rings: Ring[], k: number, i: number) => rings[Math.min(rings.length - 1, Math.max(0, i))][k] ?? 0
export function smooth(rings: Ring[], k: number, i: number, f: number) {
  const a = at(rings, k, i - 1), b = at(rings, k, i), c = at(rings, k, i + 1), d = at(rings, k, i + 2)
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
}
export function loft(rings: Ring[], shape?: Shape, sides = 40, steps = 4, gap?: (t: number) => number, crowd = 0) {
  return skinned(sides, (rings.length - 1) * steps, !gap, (u, t, v) => {
    const j = t * (rings.length - 1), i = Math.min(rings.length - 2, Math.floor(j + 1e-6)), f = j - i, g = gap?.(t) ?? 0
    const even = g < 0 ? g - u * g * 2 : g + u * (Math.PI * 2 - g * 2), a = even - crowd * Math.sin(even)
    v.set(Math.sin(a) * Math.max(0.001, smooth(rings, 1, i, f)), smooth(rings, 0, i, f), Math.cos(a) * Math.max(0.001, smooth(rings, 2, i, f)) + smooth(rings, 3, i, f))
    shape?.(v, a, t)
  }, rings[0][0] < rings[rings.length - 1][0])
}
export const ball = (r: number, x = 1, y = 1, z = 1) => new THREE.SphereGeometry(r, 20, 14).scale(x, y, z)
export type P3 = [number, number, number]
const curve = (points: P3[], closed = false) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed)
export const cord = (points: P3[], r: number, closed = false, n = points.length * 5, sides = 7) => new THREE.TubeGeometry(curve(points, closed), n, r, sides, closed)
const taper = (t: number) => Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * t))
export function lock(points: P3[], width: number, thick: number, shape: (t: number) => number = taper, from: P3 = [0, 0, 0], rows = 9, cols = 8, pace = (t: number) => t) {
  const c = curve(points), p = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(), S = new THREE.Vector3(), o = new THREE.Vector3(...from)
  return skinned(cols, rows, true, (u, along, v) => {
    const t = pace(along)
    c.getPoint(t, p)
    c.getTangent(t, T)
    S.crossVectors(T, O.copy(p).sub(o)).normalize()
    O.crossVectors(S, T)
    const a = u * Math.PI * 2, k = Math.max(0.02, shape(t))
    v.copy(p).addScaledVector(S, Math.cos(a) * width * k).addScaledVector(O, Math.sin(a) * thick * k)
  })
}
export function profile(rings: Ring[]) {
  const fine = Array.from({ length: (rings.length - 1) * 6 + 1 }, (_, n) => { const i = Math.min(rings.length - 2, (n / 6) | 0), f = n / 6 - i; return [0, 1, 2].map((k) => smooth(rings, k, i, f)) })
  return (y: number): [number, number] => {
    const i = Math.min(fine.length - 1, Math.max(1, fine.findIndex((r) => r[0] <= y) < 0 ? fine.length - 1 : fine.findIndex((r) => r[0] <= y))), a = fine[i - 1], b = fine[i], f = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0] || 1)))
    return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
  }
}
const mixed = new Map<string, string>()
export function mix(a: string, b: string, k: number) {
  const key = a + b + k, known = mixed.get(key)
  if (known) return known
  const at = (s: string, i: number) => parseInt(s.slice(i, i + 2), 16)
  const c = '#' + [1, 3, 5].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * k).toString(16).padStart(2, '0')).join('')
  mixed.set(key, c)
  return c
}
export const rib = (n: number, depth: number): Shape => (p, a) => { const w = 1 + Math.sin(a * n) * depth; p.x *= w; p.z *= w }
