import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { lambert, misty } from './mist'
import { BLOCK, Bits, box, mesh, pick } from './bits'
import { sprigCard, sprigMaterial } from './leaves'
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
  const stone = lambert({ color: '#cdbb93' }), dark = lambert({ color: '#ab9f98' }), moss = lambert({ color: '#8a9c4e' })
  const carve = misty(new THREE.MeshLambertMaterial({ color: '#77736a', emissive: '#ff8a2e', emissiveIntensity: 0 }), 'vCarve = (modelMatrix*vec4(position,1.)).y;', 'varying float vCarve;')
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
  // Every course is laid from separate worn blocks around a solid middle.
  const blocks = new Bits(box(1, 1, 1, 0.12, 1), lambert({}))
  const course = (rad: number, y: number, h: number, deep: number, n: number, tilt = 0) => {
    for (let k = 0; k < n; k++) {
      const a = ((k + (r() - 0.5) * 0.12) / n) * Math.PI * 2, rr = rad - deep / 2 + (r() - 0.5) * 0.06
      blocks.add([Math.sin(a) * rr, y + h / 2 + (r() - 0.5) * 0.03, Math.cos(a) * rr], [tilt + (r() - 0.5) * 0.04, a + (r() - 0.5) * 0.05, (r() - 0.5) * 0.04], [((Math.PI * 2 * rad) / n) * 0.985, h * (0.95 + r() * 0.08), deep], pick(r, ['#d0be96', '#c0ad86', '#b6a8a2', '#c9b68e', '#a9a0a8']), 0.88 + r() * 0.2)
    }
  }
  steps.forEach(([rad, h, y], i) => {
    g.add(mesh(new THREE.CylinderGeometry(rad - 0.3, rad - 0.3, h, 30), dark, 0, y + h / 2 - 0.06, 0))
    course(rad, y - 0.05, h, 0.62, [21, 17, 13][i])
  })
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
        const m = mesh(box(0.03, k % 2 ? 0.3 : 0.2, k % 2 ? 0.045 : 0.13, 0.01), carve, p.x + (w / 2) * Math.cos(s.rotation.z) + 0.01, p.y + (w / 2) * Math.sin(s.rotation.z), 0)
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
  const ivy = new Bits(sprigCard(0.3), sprigMaterial('ivy'))
  for (let i = 0; i < 190; i++) {
    const which = i % 3, a = Math.PI / 4 - (which * Math.PI) / 2, up = Math.pow(r(), 1.5) * (which ? 1.5 : 2.6)
    const rad = 1.92 + Math.sin(up * 0.9) * 0.1 - Math.max(0, up - 1.5) * 0.28, side = (r() - 0.5) * 0.85
    const n = new THREE.Vector3(Math.cos(a) + (r() - 0.5) * 0.9, 0.35 * r(), Math.sin(a) + (r() - 0.5) * 0.9).normalize()
    ivy.stick(new THREE.Vector3(Math.cos(a) * (rad + 0.4 - Math.abs(side) * 0.35) - Math.sin(a) * side, 0.95 + up, Math.sin(a) * (rad + 0.4 - Math.abs(side) * 0.35) + Math.cos(a) * side), n, r() * 6.28, 1 + r() * 0.8, pick(r, ['#6d9a4e', '#7fa850', '#5c8a4c', '#94b554']), 0.85 + r() * 0.35)
  }
  g.add(ivy.build())
  // layered cap, like the roof of a lantern
  g.add(mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.3, 24), dark, 0, 4.93, 0), mesh(new THREE.CylinderGeometry(0.25, 1.2, 0.95, 16), dark, 0, 5.5, 0))
  course(1.72, 4.78, 0.32, 0.6, 13)
  course(1.42, 5.08, 0.28, 0.66, 11, 0.3)
  course(1.02, 5.36, 0.28, 0.6, 8, 0.4)
  course(0.64, 5.64, 0.28, 0.5, 6, 0.4)
  g.add(mesh(box(0.5, 0.4, 0.5, 0.12, 2), stone, 0, 6.02, 0), blocks.build(BLOCK))
  // a cut crystal resting in the crown, which lifts and turns once the Hearth is awake
  const facets = mergeGeometries([new THREE.CylinderGeometry(0.03, 0.2, 0.34, 6).translate(0, 0.27, 0), new THREE.CylinderGeometry(0.2, 0.23, 0.2, 6), new THREE.CylinderGeometry(0.23, 0.05, 0.3, 6).translate(0, -0.25, 0)]).toNonIndexed()
  facets.computeVertexNormals()
  const crystal = lambert({ color: '#ffb066', emissive: '#ff7a1e', emissiveIntensity: 0.05 })
  const shard = mesh(facets.scale(1.25, 1.25, 1.25), crystal, 0, 6.56, 0)
  g.add(shard)
  shard.userData.moves = true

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
  logs.userData.moves = true
  const fire = makeFire(1.95)
  fire.group.position.y = 1.95
  g.add(fire.group)
  fire.group.userData.moves = true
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
  beam.userData.moves = true
  g.position.set(x, y0, z)
  g.rotation.y = -0.54 // an open side faces the path, so the fire is what you see first

  return {
    group: g, x, z, y0, logs, fire, light, halo, shard, beam: beam.material as THREE.ShaderMaterial,
    /** 0 cold, 1 fully awake */
    setAwake(a: number, time: number, night = 0) {
      fire.mat.uniforms.uOn.value = Math.min(1, a * 5)
      fire.mat.uniforms.uT.value = time
      carve.emissiveIntensity = 0.75 + night * 0.7 + Math.sin(time * 1.4) * 0.12
      rise.value = a <= 0 ? y0 - 1 : y0 + a * 9
      const flick = 1 + Math.sin(time * 9) * 0.05 + Math.sin(time * 14.3) * 0.04
      light.intensity = Math.min(1, a * 4) * (11 + night * 24) * flick
      ;(halo.material as THREE.SpriteMaterial).opacity = Math.min(1, a * 4) * (0.16 + night * 0.26) * flick
      crystal.emissiveIntensity = 0.05 + a * (0.14 + night * 0.7 + Math.sin(time * 1.4) * 0.06)
      shard.position.y = 6.56 + a * 0.22 + Math.sin(time * 1.2) * 0.05 * a
      shard.rotation.y = time * 0.5 * a
    },
  }
}
export type Hearth = ReturnType<typeof makeHearth>
