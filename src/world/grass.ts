import * as THREE from 'three'
import { eachTile } from '../../engine/perf/index.ts'
import { misty, softLeaf } from './mist'
import { HEARTH, PLAY, YARD, byNeighbour, groundColor, height, inYard, isShore, noise, pathDistance, rng, toYard } from './terrain'

const SPAN = 136
const FADE = 20, THIN = 28

function bake() {
  const bed = YARD.garden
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
    if (isShore(x, z) || byNeighbour(x, z, 3.1)) tall = 0
    if (Math.abs(y.x) < 3.35 && Math.abs(y.z) < 2.45) tall = 0
    if (Math.abs(y.x - bed.x) < bed.wide / 2 + 0.05 && Math.abs(y.z - bed.z) < bed.deep / 2 + 0.05) tall = 0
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
  const ground = (x: number, z: number) => {
    const at = (v: number) => THREE.MathUtils.clamp(Math.floor((v / SPAN + 0.5) * H), 0, H - 1)
    return h[at(z - PLAY.z) * H + at(x - PLAY.x)]
  }
  const bare = new Map<string, boolean>()
  const empty = (x: number, z: number, reach: number) => {
    const key = `${x},${z},${reach}`, known = bare.get(key)
    if (known !== undefined) return known
    const at = (v: number) => THREE.MathUtils.clamp(Math.floor((v / SPAN + 0.5) * C), 0, C - 1)
    let none = true
    for (let j = at(z - reach - PLAY.z); none && j <= at(z + reach - PLAY.z); j++) for (let i = at(x - reach - PLAY.x); i <= at(x + reach - PLAY.x); i++) if (color[(j * C + i) * 4 + 3] > 14) { none = false; break }
    bare.set(key, none)
    return none
  }
  return { ground, empty, color: tex(color, C, THREE.RGBAFormat, THREE.UnsignedByteType), height: heightMap }
}

export function makeGrass() {
  const maps = bake(), group = new THREE.Group()
  const grow = { value: 0.7 }
  const uniforms = { gGrow: grow, gColor: { value: maps.color }, gHeight: { value: maps.height }, gPlayer: { value: new THREE.Vector3() } }
  const layers = [
    { size: 24, tile: 1.5, clumps: 180, blades: 6, tall: 0.27, wide: 0.017, spread: 0.13 },
    { size: 74, tile: 3, clumps: 118, blades: 5, tall: 0.32, wide: 0.042, spread: 0.32 },
    { size: 74, tile: 3, clumps: 59, blades: 5, tall: 0.32, wide: 0.042, spread: 0.32 },
  ].map((l, li) => {
    const r = rng(li ? 41 : 40), g = new THREE.InstancedBufferGeometry(), blade: number[] = [], roots: number[] = []
    for (let b = 0; b < l.blades; b++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * l.spread, f = (r() - 0.5) * 2.4, h = l.tall * (0.6 + r() * 0.5), lean = h * (0.3 + r() * 0.65)
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, wx = Math.cos(f) * l.wide, wz = Math.sin(f) * l.wide
      roots.push(cx, cz, cx, cz, cx, cz)
      blade.push(cx - wx, 0, cz - wz, cx + wx, 0, cz + wz, cx - Math.sin(f) * lean, h, cz + Math.cos(f) * lean)
    }
    const corners = blade.length / 3, n = l.clumps * corners
    const pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), color = new Float32Array(n * 3).fill(1), spot = new Float32Array(n * 4), root = new Float32Array(n * 2)
    for (let c = 0; c < l.clumps; c++) {
      pos.set(blade, c * blade.length)
      root.set(roots, c * roots.length)
      const at = [r(), r(), r() * 6.28, r()]
      for (let i = 0; i < corners; i++) { spot.set(at, (c * corners + i) * 4); normal[(c * corners + i) * 3 + 1] = 1 }
    }
    const most = (Math.ceil(l.size / l.tile) + 2) ** 2
    const turf = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
    g.setAttribute('color', new THREE.BufferAttribute(color, 3))
    g.setAttribute('spot', new THREE.BufferAttribute(spot, 4))
    g.setAttribute('root', new THREE.BufferAttribute(root, 2))
    g.setAttribute('turf', turf)
    g.instanceCount = 0
    const centre = { value: new THREE.Vector2() }
    const mat = misty(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), `
      float tip = step(.01,position.y);
      vec4 own = fract(sin(vec4(dot(turf,vec2(12.9898,78.233)),dot(turf,vec2(39.346,11.135)),dot(turf,vec2(73.156,52.235)),dot(turf,vec2(26.651,97.127))))*43758.5453);
      vec2 cell = fract(spot.xy+own.xy);
      if (own.z>.5) cell = cell.yx;
      vec2 at = turf+(cell-.5)*gTile;
      float turn = mod(spot.z+own.w*6.28,6.28), tuftOwn = fract(spot.w+own.x);
      vec2 guv = (at-vec2(${PLAY.x.toFixed(1)},${PLAY.z.toFixed(1)}))/${SPAN.toFixed(1)}+.5;
      vec4 soil = texture2D(gColor, guv);
      float away = distance(at,gCentre)/(gSize*.5);
      float hgt = soil.a*(.7+tuftOwn*.6)*(1.-smoothstep(.72,1.,away))*step(.06,soil.a);
      ${li ? 'hgt *= smoothstep(8.5,12.5,distance(at,gNear));' : ''}
      float awake = 1.-smoothstep(-9., -1., beyond(at));
      hgt *= mix(.7,1.,awake);
      float comb = 1.4*sin(at.x*.31+at.y*.17)+1.2*sin(at.y*.43-at.x*.12)+.9*sin(at.x*1.3+at.y*.9)+(turn-3.14)*.3;
      float tuft = .5+.5*sin(at.x*2.3+1.3*sin(at.y*1.9))*sin(at.y*2.7+at.x*.6);
      hgt *= .62+.62*tuft;
      float ca=cos(comb), sa=sin(comb);
      ${li ? `float thin = smoothstep(${FADE}.,${THIN - 1}.,distance(at,cameraPosition.xz));
      if (gl_VertexID >= ${59 * corners}) hgt *= 1.-thin;
      transformed.xz = root + (transformed.xz-root)*(1.+gGrow*thin*(1.-tip));` : ''}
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
      vColor.rgb = base*mix(.66,1.12+tuftOwn*.3,tip)*mix(vec3(.86,1.,.95),vec3(1.16,1.06,.86),tuft*.6+tuftOwn*.4);`,
      'attribute vec4 spot; attribute vec2 turf, root; uniform sampler2D gColor,gHeight; uniform vec2 gCentre,gNear; uniform vec3 gPlayer; uniform float gSize,gTile,gGrow;')
    const base = mat.onBeforeCompile
    const near = { value: new THREE.Vector2() }
    mat.onBeforeCompile = (s, rn) => {
      base.call(mat, s, rn)
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= max(vColor.rgb, vec3(0.));')
      Object.assign(s.uniforms, uniforms, { gCentre: centre, gNear: near, gSize: { value: l.size }, gTile: { value: l.tile } })
    }
    softLeaf(mat, 'lawn' + Math.min(li, 1))
    const m = new THREE.Mesh(g, mat)
    m.frustumCulled = false
    m.receiveShadow = true
    group.add(m)
    return { g, l, m, centre, near, turf, corners }
  })
  const ahead = new THREE.Vector3(), frustum = new THREE.Frustum(), matrix = new THREE.Matrix4(), around = new THREE.Sphere()
  const view = (camera: THREE.Camera) => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    layers.forEach(({ g, l, m, centre: { value: c }, near: { value: n }, turf }, li) => {
      const list = turf.array, half = l.tile * Math.SQRT1_2
      let count = 0, changed = false
      around.radius = half + l.spread + 0.4
      eachTile(c.x, c.y, l.size / 2, l.tile, (x, z) => {
        if (li && (x - n.x) ** 2 + (z - n.y) ** 2 < (8.5 - half) ** 2) return
        if (li) {
          const away = Math.hypot(x - camera.position.x, z - camera.position.z) > THIN + half
          if (away !== (li === 2)) return
        }
        if (maps.empty(x, z, l.tile / 2 + l.spread)) return
        around.center.set(x, maps.ground(x, z), z)
        if (!frustum.intersectsSphere(around)) return
        if (list[count] !== x || list[count + 1] !== z) { list[count] = x; list[count + 1] = z; changed = true }
        count += 2
      })
      if (changed) turf.needsUpdate = true
      g.instanceCount = count / 2
      m.visible = count > 0
    })
  }
  group.userData.viewed = { view }
  return {
    group,
    update(camera: THREE.Camera, player: THREE.Vector3) {
      camera.getWorldDirection(ahead).setY(0).normalize()
      const p = camera.position
      layers[0].centre.value.set(p.x + ahead.x * 9, p.z + ahead.z * 9)
      layers[1].centre.value.set(p.x + ahead.x * 28, p.z + ahead.z * 28)
      layers[2].centre.value.copy(layers[1].centre.value)
      for (const l of [layers[1], layers[2]]) l.near.value.copy(layers[0].centre.value)
      uniforms.gPlayer.value.copy(player)
    },
    density(k: number) {
      layers.forEach((x, i) => x.g.setDrawRange(0, Math.min(x.l.clumps, Math.round(layers[Math.min(i, 1)].l.clumps * k)) * x.corners))
      grow.value = 0.7 * Math.max(0, k * 2 - 1)
    },
  }
}
