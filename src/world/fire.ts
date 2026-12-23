import * as THREE from 'three'
import { misty } from './mist'
import { rng } from './terrain'

export const HEARTH_FIRE = {
  base: 2.02,
  tongues: [
    { reach: 0, wide: 1.25, tall: 2.35 },
    { reach: 0.2, wide: 0.95, tall: 1.85 },
    { reach: 0.3, wide: 0.8, tall: 1.6 },
    { reach: 0.32, wide: 0.75, tall: 1.4 },
    { reach: 0.44, wide: 0.6, tall: 1.05 },
    { reach: 0.48, wide: 0.55, tall: 0.95 },
    { reach: 0.5, wide: 0.5, tall: 0.8 },
    { reach: 0.52, wide: 0.45, tall: 0.65 },
  ],
  logs: { thick: 0.125, long: 1.2, laid: [{ turn: 0.4, lean: 1.5, y: 2.04, out: 0 }, { turn: 1.95, lean: 1.46, y: 2.26, out: 0 }, { turn: 1.15, lean: 0.86, y: 2.42, out: 0.3 }, { turn: 4.3, lean: 0.8, y: 2.45, out: 0.3 }] },
  coals: { count: 150, spread: 0.74, y: 1.86 },
}
type FireSettings = typeof HEARTH_FIRE

const NOISE = `
  float h2(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
  float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`

function makeFlames(s: FireSettings) {
  const r = rng(11), n = s.tongues.length
  const at = new Float32Array(n * 4), shape = new Float32Array(n * 2)
  s.tongues.forEach((t, i) => {
    const a = i * 2.4 + 0.5
    at.set([Math.sin(a) * t.reach, s.base - t.reach * 0.12, Math.cos(a) * t.reach, r() * 40], i * 4)
    shape.set([t.wide, t.tall], i * 2)
  })
  const plane = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = plane.index
  geo.setAttribute('position', plane.attributes.position)
  geo.setAttribute('uv', plane.attributes.uv)
  geo.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4))
  geo.setAttribute('shape', new THREE.InstancedBufferAttribute(shape, 2))
  geo.instanceCount = n
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, s.base + 1, 0), 2)
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: { value: 0 }, uOn: { value: 0 } },
    vertexShader: `attribute vec4 at; attribute vec2 shape; varying vec2 vU; varying float vS; uniform float uT,uOn;
      void main(){ vU=uv; vS=at.w;
        float beat=.86+.1*sin(uT*3.1+at.w)+.08*sin(uT*7.3+at.w*2.);
        vec3 o=at.xyz; o.x+=sin(uT*1.7+at.w)*.05; o.z+=cos(uT*1.3+at.w)*.05;
        vec4 c=modelViewMatrix*vec4(o+vec3(0.,position.y*shape.y*beat*uOn,0.),1.);
        c.x+=position.x*shape.x*(.6+.4*uOn);
        gl_Position=projectionMatrix*c; }`,
    fragmentShader: `varying vec2 vU; varying float vS; uniform float uT,uOn;
      ${NOISE}
      void main(){
        float y=vU.y, x=(vU.x-.5)*2.;
        float slow=n2(vec2(vS,y*1.6-uT*1.5))-.5, fast=n2(vec2(x*1.6+vS,y*3.4-uT*3.1))-.5;
        x+=slow*1.15*y+fast*.45*y;
        float w=1.2*sqrt(y+.05)*pow(max(1.-y,0.),.78);
        float torn=n2(vec2(x*3.+vS*2.,y*4.6-uT*4.));
        float d=abs(x)/max(w,.001)+torn*y*.85;
        float a=smoothstep(1.04,.5,d)*smoothstep(0.,.09,y);
        float heat=clamp(1.02-d*.78-y*.6,0.,1.);
        vec3 c=mix(vec3(.88,.15,.03),vec3(1.,.4,.06),smoothstep(.05,.35,heat));
        c=mix(c,vec3(1.,.68,.2),smoothstep(.34,.68,heat));
        c=mix(c,vec3(1.,.9,.58),smoothstep(.68,1.,heat));
        a*=uOn*(.9-.35*y);
        if(a<.01) discard;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,a*.82);
      }`,
  })
  return { mesh: new THREE.Mesh(geo, mat), mat }
}

function burning(color: string, burn: THREE.IUniform<number>, cracks: number) {
  const m = new THREE.MeshLambertMaterial({ color, emissive: '#ffffff', emissiveIntensity: 1 })
  m.userData.paint = `diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.012,.009,.008), vec3(.05,.045,.043), smoothstep(.55,.85,pn(vWp*13.))), uBurn);`
  misty(m)
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.uniforms.uBurn = burn
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBurn;')
      .replace('#include <emissivemap_fragment>', `
        float seam = 1.-abs(pn(vWp*vec3(13.,8.,13.)+pn(vWp*5.)*1.6)*2.-1.), breath = .6+.4*sin(uTime*1.4+pn(vWp*2.6)*11.);
        float hot = smoothstep(${cracks.toFixed(2)},1.,seam)*breath*uBurn;
        totalEmissiveRadiance = mix(vec3(.75,.09,.01), vec3(1.5,.6,.14), hot)*hot;`)
  }
  m.customProgramCacheKey = () => 'burning' + cracks
  return m
}

export function makeFire(s: FireSettings) {
  const group = new THREE.Group(), burn = { value: 0 }, r = rng(23)
  const flames = makeFlames(s)
  flames.mesh.renderOrder = 2
  const bark = burning('#7a5638', burn, 0.86), coal = burning('#4a3a30', burn, 0.45)

  const logs = new THREE.Group()
  s.logs.laid.forEach((lie, i) => {
    const g = new THREE.CylinderGeometry(s.logs.thick * 0.9, s.logs.thick, s.logs.long, 10, 5)
    const p = g.attributes.position
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), a = Math.atan2(x, z)
      const swell = 1 + 0.09 * Math.sin(a * 3 + y * 5 + i * 2) + 0.06 * Math.sin(a * 5 - y * 9)
      p.setXYZ(k, x * swell + Math.sin(y * 3 + i) * 0.02, y, z * swell)
    }
    g.computeVertexNormals()
    const l = new THREE.Mesh(g, bark)
    l.rotation.set(lie.lean, lie.turn, 0, 'YXZ')
    l.position.set(-Math.sin(lie.turn) * lie.out, lie.y, -Math.cos(lie.turn) * lie.out)
    l.castShadow = l.receiveShadow = true
    l.visible = false
    logs.add(l)
  })

  const coals = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), coal, s.coals.count)
  const o = new THREE.Object3D()
  for (let i = 0; i < s.coals.count; i++) {
    const d = Math.sqrt((i + 0.5) / s.coals.count) * s.coals.spread, a = i * 2.4, size = 0.04 + r() * 0.04
    o.position.set(Math.sin(a) * d, s.coals.y + d * d * 0.36 + (1 - d / s.coals.spread) * 0.12 + r() * 0.03, Math.cos(a) * d)
    o.rotation.set(r() * 6, r() * 6, r() * 6)
    o.scale.set(size * 1.3, size * 0.8, size)
    o.updateMatrix()
    coals.setMatrixAt(i, o.matrix)
  }
  coals.computeBoundingSphere()
  coals.visible = false
  group.add(logs, coals, flames.mesh)
  for (const c of [logs, coals, flames.mesh]) c.userData.moves = true
  return {
    group, logs,
    set(on: number, time: number) {
      flames.mat.uniforms.uOn.value = on
      flames.mat.uniforms.uT.value = time
      flames.mesh.visible = coals.visible = on > 0
      burn.value = on
    },
  }
}
