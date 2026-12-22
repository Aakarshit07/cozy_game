import * as THREE from 'three'
import { GLOW } from '../world/buildings'

type P = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; g: number; c: THREE.Color; a: number }

/** One pooled point cloud. Additive for sparks, normal blending for smoke and chips. */
export class Particles {
  points: THREE.Points
  private list: P[] = []
  private geo = new THREE.BufferGeometry()
  constructor(private max: number, additive: boolean) {
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3))
    this.geo.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(max * 4), 4))
    this.geo.setAttribute('size', new THREE.BufferAttribute(new Float32Array(max), 1))
    this.points = new THREE.Points(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: GLOW }, uH: { value: 700 } },
      vertexShader: `attribute vec4 tint; attribute float size; varying vec4 vT; uniform float uH;
        void main(){ vT=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=size*uH/-p.z; gl_Position=projectionMatrix*p; }`,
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
    if (this.list.length >= this.max) return
    const s = o.spread ?? 0, r = () => (Math.random() - 0.5) * 2 * s, v = o.v ?? [0, 0, 0], life = (o.life ?? 1) * (0.7 + Math.random() * 0.6)
    this.list.push({ x, y, z, vx: v[0] + r(), vy: v[1] + r(), vz: v[2] + r(), life, max: life, size: o.size ?? 0.2, grow: o.grow ?? 0, g: o.g ?? 0, c: new THREE.Color(o.color ?? '#ffffff'), a: o.a ?? 1 })
  }
  update(dt: number) {
    const p = this.geo.attributes.position as THREE.BufferAttribute, t = this.geo.attributes.tint as THREE.BufferAttribute, s = this.geo.attributes.size as THREE.BufferAttribute
    this.list = this.list.filter((q) => (q.life -= dt) > 0)
    this.list.forEach((q, i) => {
      q.vy -= q.g * dt
      q.x += q.vx * dt
      q.y += q.vy * dt
      q.z += q.vz * dt
      q.size += q.grow * dt
      const k = q.life / q.max
      p.setXYZ(i, q.x, q.y, q.z)
      t.setXYZW(i, q.c.r, q.c.g, q.c.b, q.a * Math.min(1, k * 2.5, (1 - k) * 6))
      s.setX(i, q.size)
    })
    this.geo.setDrawRange(0, this.list.length)
    p.needsUpdate = t.needsUpdate = s.needsUpdate = true
  }
}
