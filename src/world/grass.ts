import * as THREE from 'three'
import { misty, softLeaf } from './mist'
import { HEARTH, PLAY, POND, groundColor, height, inYard, isShore, noise, pathDistance, rng, toYard } from './terrain'

const SPAN = 136 // metres covered by the baked ground maps

/** Bakes ground colour, grass cover and height, so each blade can match the soil it stands on. */
function bake() {
  const C = 512, H = 256, color = new Uint8Array(C * C * 4), h = new Float32Array(H * H), c = new THREE.Color(), r = rng(12)
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const x = PLAY.x + ((i + 0.5) / C - 0.5) * SPAN, z = PLAY.z + ((j + 0.5) / C - 0.5) * SPAN, k = (j * C + i) * 4
    groundColor(x, z, c).convertLinearToSRGB()
    color[k] = c.r * 255
    color[k + 1] = c.g * 255
    color[k + 2] = c.b * 255
    const y = toYard(x, z)
    let tall = 0.62 + noise(x * 2.1 + 9, z * 2.1) * 0.35 + (r() - 0.5) * 0.1
    if (inYard(x, z)) tall *= 0.62
    if (isShore(x, z) || Math.hypot(x - POND.x, z - POND.z) < POND.r) tall = 0
    if (Math.abs(y.x) < 3.35 && Math.abs(y.z) < 2.45) tall = 0
    if (Math.abs(y.x + 4.9) < 1.9 && Math.abs(y.z - 5.2) < 1.7) tall = 0
    if (Math.hypot(x - HEARTH.x, z - HEARTH.z) < 3.6) tall = 0
    tall *= THREE.MathUtils.smoothstep(pathDistance(x, z) + Math.sin(x * 3.1 + z * 2.3) * 0.16, 0.7, 1.7)
    color[k + 3] = THREE.MathUtils.clamp(tall, 0, 1) * 255
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < H; i++) h[j * H + i] = height(PLAY.x + ((i + 0.5) / H - 0.5) * SPAN, PLAY.z + ((j + 0.5) / H - 0.5) * SPAN)
  const tex = (d: Uint8Array | Float32Array, n: number, f: THREE.PixelFormat, t: THREE.TextureDataType) => {
    const o = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, f, t)
    o.magFilter = o.minFilter = THREE.LinearFilter
    o.needsUpdate = true
    return o
  }
  const half = new Uint16Array(h.length)
  h.forEach((v, i) => (half[i] = THREE.DataUtils.toHalfFloat(v)))
  const heightMap = new THREE.DataTexture(half, H, H, THREE.RedFormat, THREE.HalfFloatType)
  heightMap.magFilter = heightMap.minFilter = THREE.LinearFilter
  heightMap.needsUpdate = true
  return { color: tex(color, C, THREE.RGBAFormat, THREE.UnsignedByteType), height: heightMap }
}

/**
 * A lawn that travels with the camera. The same blades wrap around endlessly,
 * reading colour, length and height from the baked maps.
 */
export function makeGrass() {
  const maps = bake(), group = new THREE.Group()
  const uniforms = { gColor: { value: maps.color }, gHeight: { value: maps.height }, gPlayer: { value: new THREE.Vector3() } }
  const layers = [
    { size: 24, count: 46000, blades: 6, tall: 0.27, wide: 0.017, spread: 0.13 },
    { size: 74, count: 72000, blades: 5, tall: 0.32, wide: 0.042, spread: 0.32 },
  ].map((l, li) => {
    const r = rng(40 + li), g = new THREE.InstancedBufferGeometry(), pos: number[] = [], tip: number[] = []
    for (let b = 0; b < l.blades; b++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * l.spread, f = (r() - 0.5) * 2.4, h = l.tall * (0.6 + r() * 0.5), lean = h * (0.3 + r() * 0.65)
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, wx = Math.cos(f) * l.wide, wz = Math.sin(f) * l.wide
      pos.push(cx - wx, 0, cz - wz, cx + wx, 0, cz + wz, cx - Math.sin(f) * lean, h, cz + Math.cos(f) * lean)
      tip.push(0, 0, 1)
    }
    const n = pos.length / 3, spot = new Float32Array(l.count * 4)
    for (let i = 0; i < l.count; i++) spot.set([r() * l.size, r() * l.size, r() * 6.28, r()], i * 4)
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [0, 1, 0]).flat(), 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n * 3).fill(1), 3))
    g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1))
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4))
    g.instanceCount = l.count
    const centre = { value: new THREE.Vector2() }
    const mat = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), /* glsl */ `
      vec2 at = mod(spot.xy-gCentre+gSize*.5, gSize)-gSize*.5+gCentre;
      vec2 guv = (at-vec2(${PLAY.x.toFixed(1)},${PLAY.z.toFixed(1)}))/${SPAN.toFixed(1)}+.5;
      vec4 soil = texture2D(gColor, guv);
      float away = distance(at,gCentre)/(gSize*.5);
      float hgt = soil.a*(.7+spot.w*.6)*(1.-smoothstep(.72,1.,away))*step(.06,soil.a);
      ${li ? 'hgt *= smoothstep(8.5,12.5,distance(at,gNear));' : ''}
      float awake = 1.-smoothstep(uR-9., uR-1., distance(at,uC));
      hgt *= mix(.7,1.,awake);
      // blades lie the way the wind has combed them, in tufts
      float comb = 1.4*sin(at.x*.31+at.y*.17)+1.2*sin(at.y*.43-at.x*.12)+.9*sin(at.x*1.3+at.y*.9)+(spot.z-3.14)*.3;
      float tuft = .5+.5*sin(at.x*2.3+1.3*sin(at.y*1.9))*sin(at.y*2.7+at.x*.6);
      hgt *= .62+.62*tuft;
      float ca=cos(comb), sa=sin(comb);
      vec3 b = transformed*vec3(1.,hgt,1.)*step(.001,hgt);
      b.xz = mat2(ca,-sa,sa,ca)*b.xz;
      float gust = sin(uTime*1.3+at.x*.32+at.y*.21)+.5*sin(uTime*2.7+at.x*.9);
      b.xz += vec2(.045,.025)*gust*tip*hgt*(.4+.6*awake);
      vec2 off = at-gPlayer.xz; float push = 1.-smoothstep(.15,.6,length(off));
      b.xz += normalize(off+.001)*push*tip*.14; b.y *= 1.-push*.6;
      float e=.6;
      float h0=texture2D(gHeight,guv).r;
      vec3 up = normalize(vec3(h0-texture2D(gHeight,guv+vec2(e/${SPAN.toFixed(1)},0.)).r, e, h0-texture2D(gHeight,guv+vec2(0.,e/${SPAN.toFixed(1)})).r));
      transformed = vec3(at.x,h0-.015,at.y)+b;
      vNormal = normalize(normalMatrix*up);
      vec3 base = pow(soil.rgb,vec3(2.2));
      vColor.rgb = base*mix(.66,1.12+spot.w*.3,tip)*mix(vec3(.86,1.,.95),vec3(1.16,1.06,.86),tuft*.6+spot.w*.4);`,
      'attribute vec4 spot; attribute float tip; uniform sampler2D gColor,gHeight; uniform vec2 gCentre,gNear; uniform vec3 gPlayer; uniform float gSize;')
    const base = mat.onBeforeCompile
    const near = { value: new THREE.Vector2() }
    mat.onBeforeCompile = (s, rn) => {
      base.call(mat, s, rn)
      // edge smoothing can push a thin blade's colour below zero
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= max(vColor.rgb, vec3(0.));')
      Object.assign(s.uniforms, uniforms, { gCentre: centre, gNear: near, gSize: { value: l.size } })
    }
    softLeaf(mat, 'lawn' + li)
    const m = new THREE.Mesh(g, mat)
    m.frustumCulled = false
    m.receiveShadow = true
    group.add(m)
    return { g, l, centre, near }
  })
  const ahead = new THREE.Vector3()
  return {
    group,
    update(camera: THREE.Camera, player: THREE.Vector3) {
      camera.getWorldDirection(ahead).setY(0).normalize()
      const p = camera.position
      layers[0].centre.value.set(p.x + ahead.x * 9, p.z + ahead.z * 9)
      layers[1].centre.value.set(p.x + ahead.x * 28, p.z + ahead.z * 28)
      layers[1].near.value.copy(layers[0].centre.value)
      uniforms.gPlayer.value.copy(player)
    },
    /** Thin the lawn evenly on slower computers. */
    density(k: number) { for (const x of layers) x.g.instanceCount = Math.round(x.l.count * k) },
  }
}
