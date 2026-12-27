import * as THREE from 'three'

export const SLIM = 'uniform float uPixel; attribute vec4 side;'
export const SLIM_WIDE = `
  vec3 slimAt = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  float slimWide = distance(cameraPosition,slimAt)*uPixel*.6;
  transformed += side.xyz*max(0.,slimWide-side.w);
  float slimmed = smoothstep(.35,1.,slimWide/max(side.w,.0001));
  vNormal = normalize(mix(vNormal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,slimmed*.85));
  vColor.rgb *= 1.-.36*slimmed;`

export function slim(g: THREE.BufferGeometry, side: (i: number, out: THREE.Vector3) => number) {
  const n = g.attributes.position.count, all = new Float32Array(n * 4), v = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    all[i * 4 + 3] = side(i, v.set(0, 0, 0))
    all.set([v.x, v.y, v.z], i * 4)
  }
  return g.setAttribute('side', new THREE.BufferAttribute(all, 4))
}

export const round = (g: THREE.BufferGeometry, wide: (y: number) => number) => {
  const p = g.attributes.position
  return slim(g, (i, out) => {
    out.set(p.getX(i), 0, p.getZ(i))
    if (out.lengthSq() > 1e-12) out.normalize()
    return wide(p.getY(i))
  })
}
export const solid = (g: THREE.BufferGeometry) => slim(g, () => 1)

export const pixelAt = (fov: number, tall: number) => (2 * Math.tan((fov * Math.PI) / 360)) / tall

export function turned(g: THREE.BufferGeometry, lean: number, turn: number) {
  const s = g.attributes.side as THREE.BufferAttribute, v = new THREE.Vector3(), x = new THREE.Vector3(1, 0, 0), y = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < s.count; i++) {
    v.fromBufferAttribute(s, i).applyAxisAngle(x, lean).applyAxisAngle(y, turn)
    s.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}
