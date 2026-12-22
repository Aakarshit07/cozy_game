import * as THREE from 'three'
import { lambert, misty, softLeaf } from './mist'
import { Bits, box, mesh, pick } from './bits'
import { leafGeometry } from './cottage'
import { height, rng } from './terrain'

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
  // ivy has had a hundred quiet years with it
  const ivy = new Bits(leafGeometry(), softLeaf(misty(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), 'yardleaf'))
  for (let i = 0; i < 330; i++) {
    const which = i % 3, a = Math.PI / 4 - (which * Math.PI) / 2, up = Math.pow(r(), 1.5) * (which ? 1.5 : 2.6)
    const rad = 1.92 + Math.sin(up * 0.9) * 0.1 - Math.max(0, up - 1.5) * 0.28, side = (r() - 0.5) * 0.85
    const n = new THREE.Vector3(Math.cos(a) + (r() - 0.5) * 0.9, 0.35 * r(), Math.sin(a) + (r() - 0.5) * 0.9).normalize()
    ivy.stick(new THREE.Vector3(Math.cos(a) * (rad + 0.4 - Math.abs(side) * 0.35) - Math.sin(a) * side, 0.95 + up, Math.sin(a) * (rad + 0.4 - Math.abs(side) * 0.35) + Math.cos(a) * side), n, r() * 6.28, 1 + r() * 0.8, pick(r, ['#5e8f3c', '#6d9f42', '#4f8040', '#83ad4b']), 0.85 + r() * 0.35)
  }
  g.add(ivy.build())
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
