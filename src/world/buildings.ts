import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { lambert, misty } from './mist'
import { COTTAGE, height, rng } from './terrain'

const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return o
}
const box = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1))

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,.42)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
export const GLOW = glowTexture()
export const glow = (color: string, size: number, opacity = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }))
  s.scale.setScalar(size)
  return s
}

/** Soft layered flame. Three crossed teardrops that flicker in the shader. */
export function makeFire(size: number) {
  const g = new THREE.Group()
  const shape = new THREE.PlaneGeometry(1, 1.7, 1, 1).translate(0, 0.75, 0)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOn: { value: 0 } },
    vertexShader: `varying vec2 vU; uniform float uOn; void main(){ vU=uv;
      vec4 c=modelViewMatrix*vec4(0.,position.y*uOn,0.,1.); c.x+=position.x*length(modelMatrix[0].xyz)*uOn; gl_Position=projectionMatrix*c; }`,
    fragmentShader: /* glsl */ `varying vec2 vU; uniform float uT,uOn;
      void main(){ vec2 p=vec2((vU.x-.5)*2.,vU.y);
        p.x+=(sin(p.y*7.-uT*7.)*.16+sin(p.y*13.-uT*11.)*.07)*p.y;
        float w=.62*sqrt(max(p.y+.04,0.))*pow(max(1.-p.y,0.),.75)*1.75;
        float d=abs(p.x)/max(w,.001);
        float a=smoothstep(1.,.72,d);
        vec3 c=mix(vec3(1.,.36,.08),vec3(1.,.68,.18),smoothstep(.95,.45,d+p.y*.35));
        c=mix(c,vec3(1.,.95,.7),smoothstep(.62,.2,d+p.y*.8));
        if(a*uOn<.02) discard;
        gl_FragColor=vec4(c,a*uOn);
        #include <colorspace_fragment>
      }`,
  })
  g.add(new THREE.Mesh(shape, mat))
  g.scale.setScalar(size)
  return { group: g, mat }
}

export function makeCottage() {
  const g = new THREE.Group()
  const plaster = lambert({ color: '#efe0c4' }), beam = lambert({ color: '#6b4a34' }), stone = lambert({ color: '#a39d8f' })
  const thatch = [lambert({ color: '#c49a55' }), lambert({ color: '#b98d4b' }), lambert({ color: '#cda565' })]
  const wood = lambert({ color: '#9a6b43' }), door = lambert({ color: '#3f7f78' })
  const pane = misty(new THREE.MeshLambertMaterial({ color: '#59666b', emissive: '#ffb14e', emissiveIntensity: 0 }))
  const r = rng(77)
  const W = 6.4, D = 4.6, H = 2.5, RISE = 2.5

  // foundation stones
  for (let i = 0; i < 46; i++) {
    const side = i % 4, u = r() - 0.5
    const x = side < 2 ? u * W : (side === 2 ? 1 : -1) * (W / 2)
    const z = side < 2 ? (side ? 1 : -1) * (D / 2) : u * D
    if (side === 1 && Math.abs(x - 0.6) < 0.8) continue
    const s = mesh(box(0.5 + r() * 0.4, 0.4 + r() * 0.2, 0.42, 0.14), stone, x, 0.16, z)
    s.rotation.y = side < 2 ? 0 : Math.PI / 2
    g.add(s)
  }
  // walls and gables in one piece
  const outline = new THREE.Shape([[-D / 2, 0], [D / 2, 0], [D / 2, H], [0, H + RISE], [-D / 2, H]].map(([a, b]) => new THREE.Vector2(a, b)))
  g.add(mesh(new THREE.ExtrudeGeometry(outline, { depth: W, bevelEnabled: false }).translate(0, 0, -W / 2).rotateY(Math.PI / 2), plaster))
  // timber frame
  for (const x of [-W / 2, -1.1, W / 2]) for (const z of [-D / 2, D / 2]) g.add(mesh(box(0.24, H, 0.24), beam, x, H / 2, z))
  for (const z of [-D / 2, D / 2]) g.add(mesh(box(W + 0.3, 0.22, 0.24), beam, 0, H, z))
  for (const x of [-W / 2, W / 2]) {
    g.add(mesh(box(0.24, 0.22, D + 0.2), beam, x, H, 0), mesh(box(0.22, RISE - 0.2, 0.22), beam, x, H + RISE / 2 - 0.15, 0))
  }

  // Thatched roof in strips. The storm took two of them; the bare rafters show.
  const slope = Math.atan2(RISE, D / 2), len = Math.hypot(RISE, D / 2) + 0.95
  const strips = 9, sw = (W + 1.3) / strips
  for (const side of [1, -1]) for (let i = 0; i < strips; i++) {
    const x = -(W + 1.3) / 2 + sw * (i + 0.5)
    const gone = side === 1 && (i === 6 || i === 7)
    if (gone) {
      const raf = mesh(box(0.13, 0.13, len - 0.3), beam)
      raf.position.set(x, H + RISE / 2 + 0.2, (side * D) / 4)
      raf.rotation.x = side * slope
      g.add(raf)
      continue
    }
    for (let row = 0; row < 4; row++) {
      const part = len / 4
      const s = mesh(box(sw + 0.05, 0.3, part + 0.24, 0.13), thatch[(r() * 3) | 0])
      const along = -len / 2 + part * (row + 0.5) + 0.42
      s.position.set(x, H + RISE / 2 + 0.16 - Math.sin(slope) * along + (r() - 0.5) * 0.05 + (3 - row) * 0.035, side * (D / 4 + Math.cos(slope) * along))
      s.rotation.x = side * (slope - 0.05)
      s.rotation.z = (r() - 0.5) * 0.03
      g.add(s)
    }
  }
  const hole = mesh(box(sw * 2, 0.04, len - 0.85), lambert({ color: '#3a2f2a' }), -(W + 1.3) / 2 + sw * 7, H + RISE / 2 + 0.07, D / 4 + 0.03)
  hole.rotation.x = slope
  g.add(hole)
  for (let i = 0; i < 7; i++) {
    const s = mesh(box((W + 1.35) / 7 + 0.05, 0.34, 0.62, 0.16), thatch[i % 3], -(W + 1.35) / 2 + ((W + 1.35) / 7) * (i + 0.5), H + RISE + 0.24, 0)
    if (i !== 5) g.add(s)
  }

  // chimney
  const cx = -1.9
  for (let i = 0; i < 7; i++) g.add(mesh(box(0.86 + (r() - 0.5) * 0.1, 0.36, 0.86 + (r() - 0.5) * 0.1, 0.1), stone, cx, H + 0.95 + i * 0.34, -0.95))
  g.add(mesh(box(1.08, 0.2, 1.08, 0.07), stone, cx, H + 3.32, -0.95))

  // round-topped door with a stone step
  const arch = (w: number, h: number, depth: number) => {
    const s = new THREE.Shape()
    s.moveTo(-w / 2, 0)
    s.lineTo(w / 2, 0)
    s.lineTo(w / 2, h - w / 2)
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
    s.lineTo(-w / 2, 0)
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, curveSegments: 18 })
  }
  g.add(mesh(arch(1.36, 2.12, 0.1), beam, 0.6, 0.05, D / 2), mesh(arch(1.06, 1.94, 0.1), door, 0.6, 0.08, D / 2 + 0.07))
  g.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), lambert({ color: '#e0b558' }), 0.98, 1, D / 2 + 0.24))
  g.add(mesh(box(1.7, 0.18, 0.8, 0.08), stone, 0.6, 0.08, D / 2 + 0.5))

  // windows with shutters; one shutter hangs loose
  const windowAt = (x: number, z: number, ry: number, broken: boolean) => {
    const w = new THREE.Group()
    w.add(mesh(box(1.12, 1.04, 0.14), beam), mesh(box(0.92, 0.84, 0.16, 0.02), pane, 0, 0, 0.02))
    w.add(mesh(box(0.06, 0.84, 0.2, 0.02), beam, 0, 0, 0.03), mesh(box(0.92, 0.06, 0.2, 0.02), beam, 0, 0, 0.03))
    for (const s of [-1, 1]) {
      const sh = mesh(box(0.44, 1, 0.07, 0.03), door, s * 0.8, 0, 0.07)
      if (broken && s === 1) {
        sh.rotation.z = -0.32
        sh.position.y = -0.14
      }
      w.add(sh)
    }
    w.add(mesh(box(1.3, 0.24, 0.32, 0.05), wood, 0, -0.68, 0.17))
    w.position.set(x, 1.52, z)
    w.rotation.y = ry
    g.add(w)
  }
  windowAt(-2.1, D / 2 + 0.03, 0, true)
  windowAt(2.3, D / 2 + 0.03, 0, false)
  windowAt(W / 2 + 0.03, 0, Math.PI / 2, false)

  // what the storm left in the yard
  const yard: [number, number, number][] = [[3.6, 3.9, 0.7], [4.3, 3.3, 1.5], [2.9, 4.3, -0.3], [-3.9, 3.4, 0.4]]
  for (const [x, z, a] of yard) {
    const p = mesh(box(1.6, 0.09, 0.26, 0.03), wood, x, 0.08, z)
    p.rotation.set(0, a, 0.04)
    g.add(p)
  }
  const barrel = mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.85, 14), wood, -2.95, 0.42, D / 2 + 0.75)
  g.add(barrel)
  for (const y of [0.2, 0.62]) g.add(mesh(new THREE.TorusGeometry(0.345, 0.025, 6, 20).rotateX(Math.PI / 2), beam, -2.95, y, D / 2 + 0.75))

  const lamp = new THREE.PointLight('#ffb765', 0, 9, 1.5)
  lamp.position.set(0.2, 1.7, D / 2 + 1.4)
  g.add(lamp)
  g.position.set(COTTAGE.x, 0, COTTAGE.z)
  g.rotation.y = COTTAGE.turn
  g.updateMatrixWorld(true)
  return { group: g, pane, lamp, chimney: g.localToWorld(new THREE.Vector3(cx, H + 3.7, -0.95)), size: { W, D } }
}

/**
 * The Hearth: a giant stone lantern. Four leaning pillars hold a cap over a
 * bowl of fire, and the carvings light from the ground up when it wakes.
 */
export function makeHearth(x: number, z: number) {
  const g = new THREE.Group()
  const stone = lambert({ color: '#b6b0a1' }), dark = lambert({ color: '#8f8a7e' }), moss = lambert({ color: '#7f9a50' })
  const carve = misty(new THREE.MeshLambertMaterial({ color: '#77736a', emissive: '#ff9a3c', emissiveIntensity: 0 }), 'vCarve = (modelMatrix*vec4(position,1.)).y;', 'varying float vCarve;')
  const rise = { value: -1 }
  const base = carve.onBeforeCompile
  carve.onBeforeCompile = (s, r) => {
    base.call(carve, s, r)
    s.uniforms.uRise = rise
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCarve; uniform float uRise;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(uRise+.4,uRise-.4,vCarve);')
  }
  carve.customProgramCacheKey = () => 'carve'
  const y0 = height(x, z)
  const r = rng(5)

  const steps: [number, number, number][] = [[3.5, 0.34, 0], [2.8, 0.34, 0.34], [2.15, 0.34, 0.68]]
  steps.forEach(([rad, h, y], i) => {
    g.add(mesh(new THREE.CylinderGeometry(rad - 0.05, rad + 0.06, h, 40), i % 2 ? dark : stone, 0, y + h / 2 - 0.05, 0))
  })
  const ring = mesh(new THREE.TorusGeometry(2.45, 0.05, 6, 64).rotateX(Math.PI / 2), carve, 0, 0.64, 0)
  g.add(ring)

  for (let i = 0; i < 4; i++) {
    const pillar = new THREE.Group()
    const curve = new THREE.CatmullRomCurve3([[1.85, 0.8], [1.98, 2.1], [1.62, 3.5], [0.95, 4.65]].map(([a, b]) => new THREE.Vector3(a, b, 0)))
    const n = 7
    for (let k = 0; k < n; k++) {
      const p = curve.getPointAt((k + 0.5) / n), t = curve.getTangentAt((k + 0.5) / n)
      const w = 0.74 - k * 0.045
      const s = mesh(box(w, 0.66, w * 1.05, 0.1), k % 3 === 1 ? dark : stone, p.x, p.y, 0)
      s.rotation.z = Math.atan2(t.y, t.x) - Math.PI / 2
      s.rotation.y = (r() - 0.5) * 0.08
      pillar.add(s)
      // a carved flame-mark on the outer face of each block
      if (k > 0 && k < 6) {
        const m = mesh(box(0.05, 0.36, k % 2 ? 0.1 : 0.24, 0.02), carve, p.x + (w / 2) * Math.cos(s.rotation.z) + 0.01, p.y + (w / 2) * Math.sin(s.rotation.z), 0)
        m.rotation.z = s.rotation.z
        m.castShadow = false
        pillar.add(m)
      }
    }
    if (i !== 1) pillar.add(mesh(new THREE.SphereGeometry(0.42, 12, 8).scale(1, 0.35, 1), moss, 1.95, 1.05 + i * 0.1, 0.25))
    pillar.rotation.y = (i * Math.PI) / 2 + Math.PI / 4
    g.add(pillar)
  }
  // layered cap, like the roof of a lantern
  g.add(mesh(new THREE.CylinderGeometry(1.5, 1.72, 0.34, 8), stone, 0, 4.95, 0))
  g.add(mesh(new THREE.TorusGeometry(1.5, 0.05, 6, 48).rotateX(Math.PI / 2), carve, 0, 5.15, 0))
  g.add(mesh(new THREE.CylinderGeometry(0.72, 1.4, 0.62, 8), dark, 0, 5.4, 0), mesh(new THREE.CylinderGeometry(0.3, 0.66, 0.5, 8), stone, 0, 5.94, 0))
  const shard = mesh(new THREE.OctahedronGeometry(0.3).scale(0.7, 1.7, 0.7), carve, 0, 6.75, 0)
  g.add(shard)

  // fire bowl
  const bowl = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.34, 0.35], [0.5, 0.62], [1.02, 1.02], [1.06, 1.16], [0.92, 1.12], [0.5, 0.84], [0, 0.8]].map(([a, b]) => new THREE.Vector2(a, b)), 32)
  g.add(mesh(bowl, dark, 0, 0.98, 0))
  const logs = new THREE.Group()
  const bark = lambert({ color: '#7a5638' })
  for (let i = 0; i < 4; i++) {
    const l = mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.05, 9), bark)
    l.rotation.set(1.05, (i * Math.PI) / 2 + 0.4, 0, 'YXZ')
    l.position.set(Math.sin(l.rotation.y) * -0.22, 2.15, Math.cos(l.rotation.y) * -0.22)
    l.visible = false
    logs.add(l)
  }
  g.add(logs)
  const fire = makeFire(1.95)
  fire.group.position.y = 1.95
  g.add(fire.group)
  const halo = glow('#ff9d45', 7, 0)
  halo.position.y = 2.8
  g.add(halo)
  const light = new THREE.PointLight('#ff9b4a', 0, 30, 1.4)
  light.position.y = 3
  g.add(light)

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 90, 24, 1, true).translate(0, 45, 0),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uA: { value: 0 } },
      vertexShader: `varying vec2 vU; varying float vF; void main(){ vU=uv; vec3 n=normalize(normalMatrix*normal); vF=pow(abs(n.z),2.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vU; varying float vF; uniform float uA; void main(){ gl_FragColor=vec4(vec3(1.,.72,.36)*uA*vF*pow(1.-vU.y,1.6),1.); }`,
    }),
  )
  beam.position.y = 6
  g.add(beam)
  g.position.set(x, y0, z)
  g.rotation.y = -0.54 // an open side faces the path, so the fire is what you see first

  return {
    group: g, x, z, y0, logs, fire, light, halo, shard, beam: beam.material as THREE.ShaderMaterial,
    /** 0 cold, 1 fully awake */
    setAwake(a: number, time: number) {
      fire.mat.uniforms.uOn.value = Math.min(1, a * 5)
      fire.mat.uniforms.uT.value = time
      carve.emissiveIntensity = 1.5 + Math.sin(time * 1.4) * 0.2
      rise.value = a <= 0 ? y0 - 1 : y0 + a * 9
      const flick = 1 + Math.sin(time * 9) * 0.05 + Math.sin(time * 14.3) * 0.04
      light.intensity = Math.min(1, a * 4) * 34 * flick
      ;(halo.material as THREE.SpriteMaterial).opacity = Math.min(1, a * 4) * 0.42 * flick
      shard.position.y = 6.75 + a * 0.35 + Math.sin(time * 1.2) * 0.09 * a
      shard.rotation.y = time * 0.5 * a
    },
  }
}
export type Hearth = ReturnType<typeof makeHearth>
