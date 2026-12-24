import * as THREE from 'three'
import { createPool } from '../../engine/perf/index.ts'
import { GLOW } from '../world/buildings'
import { mist } from '../world/mist'

type P = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; g: number; c: THREE.Color; a: number }

export class Particles {
  points: THREE.Points
  private pool: ReturnType<typeof createPool<P>>
  private geo = new THREE.BufferGeometry()
  constructor(max: number, additive: boolean) {
    this.pool = createPool(max, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, grow: 0, g: 0, c: new THREE.Color(), a: 1 }))
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3))
    this.geo.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(max * 4), 4))
    this.geo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(max), 1))
    this.points = new THREE.Points(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: GLOW }, uH: { value: 700 }, uSee: mist.uSee },
      vertexShader: `attribute vec4 tint; attribute float size; varying vec4 vT; uniform float uH, uSee;
        void main(){ vT=tint; vec4 p=modelViewMatrix*vec4(position,1.); float far=max(-p.z,.01);
        vT.a*=smoothstep(size*1.5,size*5.,far)*(1.-smoothstep(uSee-1.,uSee-2.,far)*smoothstep(.3,.18,(length(p.xy)-size*.5)/far)); gl_PointSize=size*uH/-p.z; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform sampler2D map; varying vec4 vT; void main(){ gl_FragColor=vec4(vT.rgb,vT.a*texture2D(map,gl_PointCoord).a);
        #include <colorspace_fragment>
      }`,
    }))
    this.points.frustumCulled = false
  }
  resize(h: number) {
    ;(this.points.material as THREE.ShaderMaterial).uniforms.uH.value = h
  }
  add(x: number, y: number, z: number, o: { v?: [number, number, number]; spread?: number; life?: number; size?: number; grow?: number; g?: number; color?: string; a?: number } = {}) {
    const q = this.pool.take()
    if (!q) return
    const s = o.spread ?? 0, r = () => (Math.random() - 0.5) * 2 * s, v = o.v ?? [0, 0, 0], life = (o.life ?? 1) * (0.7 + Math.random() * 0.6)
    q.x = x; q.y = y; q.z = z
    q.vx = v[0] + r(); q.vy = v[1] + r(); q.vz = v[2] + r()
    q.life = q.max = life
    q.size = o.size ?? 0.2; q.grow = o.grow ?? 0; q.g = o.g ?? 0; q.a = o.a ?? 1
    q.c.set(o.color ?? '#ffffff')
  }
  update(dt: number) {
    const p = this.geo.attributes.position as THREE.BufferAttribute, t = this.geo.attributes.tint as THREE.BufferAttribute, s = this.geo.attributes.size as THREE.BufferAttribute
    this.pool.each((q, i) => {
      if ((q.life -= dt) <= 0) return false
      q.vy -= q.g * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.z += q.vz * dt
      q.size += q.grow * dt
      const k = q.life / q.max
      p.setXYZ(i, q.x, q.y, q.z)
      t.setXYZW(i, q.c.r, q.c.g, q.c.b, q.a * Math.min(1, k * 2.5, (1 - k) * 6))
      s.setX(i, q.size)
      return true
    })
    const n = this.pool.count
    this.points.visible = n > 0
    this.geo.setDrawRange(0, n)
    for (const a of [p, t, s]) if (n) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, n * a.itemSize)
      a.needsUpdate = true
    }
  }
}
