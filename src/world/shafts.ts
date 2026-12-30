import * as THREE from 'three'
import { CLEARED, mist } from './mist'

const SHAFTS = { across: 9, cell: 6.5, share: 0.5, long: 15, wide: [0.7, 2.6], steep: 0.62, noon: 0.26, low: 1, waking: 1.7, power: 0.34 }

export function makeShafts() {
  const n = SHAFTS.across, half = (n - 1) / 2, reach = (half * SHAFTS.cell).toFixed(1), cells = new Float32Array(n * n * 2)
  for (let i = 0; i < n * n; i++) cells.set([(i % n) - half, Math.floor(i / n) - half], i * 2)
  const plane = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry()
  geo.index = plane.index
  geo.setAttribute('position', plane.attributes.position)
  geo.setAttribute('uv', plane.attributes.uv)
  geo.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 2))
  geo.instanceCount = n * n
  const uniforms = { uC: mist.uC, uR: mist.uR, uHome: mist.uHome, uLamp: mist.uLamp, uTime: mist.uTime, uFrom: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uTint: { value: new THREE.Color() }, uA: { value: 0 } }
  const group = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms,
    vertexShader: `${CLEARED}
      attribute vec2 cell; uniform vec3 uFrom, uDir; uniform float uTime, uA; varying vec2 vU; varying float vA, vS;
      float h(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      void main(){
        vec2 at=floor(uFrom.xz/${SHAFTS.cell.toFixed(1)})+cell;
        float a=h(at), b=h(at+17.), c=h(at+41.);
        vec3 foot=vec3((at.x+a)*${SHAFTS.cell.toFixed(1)}, uFrom.y-1., (at.y+b)*${SHAFTS.cell.toFixed(1)});
        vec3 mid=foot+uDir*${(SHAFTS.long * 0.4).toFixed(1)}, eye=mid-cameraPosition;
        vec3 side=cross(uDir,normalize(eye)); float open=length(side);
        vec3 p=foot+uDir*uv.y*${SHAFTS.long.toFixed(1)}+side/max(open,.001)*position.x*mix(${SHAFTS.wide[0].toFixed(1)},${SHAFTS.wide[1].toFixed(1)},c)*(.75+.5*uv.y);
        vU=uv; vS=c*40.;
        vA=uA*step(c,${SHAFTS.share.toFixed(2)})*smoothstep(.15,.5,open)*smoothstep(3.,9.,length(eye));
        vA*=1.-smoothstep(${(half * SHAFTS.cell * 0.6).toFixed(1)},${reach},distance(foot.xz,uFrom.xz));
        vA*=1.-smoothstep(-5.,-1.,beyond(foot.xz));
        vA*=.65+.35*sin(uTime*.23+a*20.);
        gl_Position=vA>.001?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `uniform vec3 uTint; uniform float uTime; varying vec2 vU; varying float vA, vS;
      void main(){
        float x=vU.x, edge=sin(x*3.1416), streak=.72+.28*sin(x*17.+vS+sin(uTime*.11+vS)*2.);
        gl_FragColor=vec4(uTint*vA*edge*edge*streak*smoothstep(0.,.3,vU.y)*smoothstep(1.,.45,vU.y),1.);
      }`,
  }))
  group.frustumCulled = false
  group.renderOrder = 10
  return {
    group,
    update(sun: THREE.Vector3, tint: THREE.Color, night: number, from: THREE.Vector3, waking: number) {
      const low = 1 - THREE.MathUtils.smoothstep(sun.y, 0.25, 0.7)
      uniforms.uDir.value.copy(sun).setY(Math.max(sun.y, SHAFTS.steep)).normalize()
      uniforms.uFrom.value.copy(from)
      uniforms.uTint.value.copy(tint)
      uniforms.uA.value = SHAFTS.power * (1 - night) * Math.max(THREE.MathUtils.lerp(SHAFTS.noon, SHAFTS.low, low), waking * SHAFTS.waking)
      group.visible = uniforms.uA.value > 0.002
    },
  }
}
