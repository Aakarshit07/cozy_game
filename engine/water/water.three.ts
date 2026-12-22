import * as THREE from 'three'
import { RING_LIFE, Ripples, type Lake } from './index.ts'

/** Objects on this layer are drawn in the reflection. Use `reflects()` rather than setting it yourself. */
export const MIRROR_LAYER = 5

/** Shows (or stops showing) an object and everything in it in the reflection. `only`: draw it nowhere else. */
export function reflects(o: THREE.Object3D, on = true, only = false) {
  o.traverse((c) => {
    if (on) c.layers.enable(MIRROR_LAYER)
    else c.layers.disable(MIRROR_LAYER)
    if (only) c.layers.disable(0)
  })
  return o
}

export type WaterHook = {
  /** Shared by reference, so the game's own uniforms drive the water. */
  uniforms: Record<string, THREE.IUniform>
  /** Must define `vec3 waterAir(vec3 colour, vec3 p)`, the game's fog, and `float waterLife(vec3 p)`, 0 asleep to 1 awake. */
  glsl: string
}
const NO_HOOK: WaterHook = { uniforms: {}, glsl: 'vec3 waterAir(vec3 c, vec3 p){ return c; } float waterLife(vec3 p){ return 1.; }' }

export type WaterOptions = {
  lake: Lake
  shallow?: THREE.ColorRepresentation
  deep?: THREE.ColorRepresentation
  /** Metres of water after which about a third of the bed still shows. */
  clarity?: number
  hook?: WaterHook
}

const FRAGMENT = /* glsl */ `
#include <common>
uniform sampler2D uLake, uMirror;
uniform mat4 uMirrorAt;
uniform vec3 uBox, uShallow, uDeep, uSunDir, uSun, uSky, uGlowAt, uGlow;
uniform vec4 uRings[RINGS];
uniform float uClock, uClarity;
varying vec3 vP;

float wh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
/** Smooth noise: slope in xy, value in z. */
vec3 wn(vec2 p){
  vec2 i=floor(p), f=fract(p), u=f*f*(3.-2.*f), du=6.*f*(1.-f);
  float a=wh(i), b=wh(i+vec2(1,0)), c=wh(i+vec2(0,1)), d=wh(i+vec2(1,1));
  return vec3(du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx), a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y);
}
WATER_HOOK
vec3 mirrored(vec2 uv){ return min(texture2D(uMirror, clamp(uv, .002, .998)).rgb, vec3(3.)); }

void main(){
  vec2 p = vP.xz;
  vec2 lake = texture2D(uLake, (p-uBox.xy)/(2.*uBox.z)+.5).xy;
  float t = uClock, life = waterLife(vP);
  float hand = wn(p*1.3).z;                                    // an uneven hand, so no edge is mechanical
  float lap = life*(sin(t*.55+wn(p*.35).z*7.)*.05+sin(t*.9+p.x*.6)*.02);
  float inside = -lake.x + (hand-.5)*.14 + lap;                // metres in from a softly wandering shoreline
  float cover = smoothstep(.0, .13, inside);
  if (cover < .004) discard;
  float depth = max(lake.y, 0.);

  vec3 toEye = cameraPosition-vP;
  float far = length(toEye);
  vec3 V = toEye/far;

  // still water, with patches where a breath of wind passes over
  float wind = smoothstep(.42,.72, wn(p*.13+vec2(t*.05,-t*.03)).z*.7+wn(p*.31-t*.06).z*.3);
  vec2 slope = wn(p*vec2(.8,1.1)+vec2(t*.16,t*.11)).xy*.018;
  slope += wn(p*vec2(2.3,3.1)+vec2(-t*.3,t*.24)).xy*(.007+.03*wind);
  #ifndef WATER_LOW
    slope += wn(p*vec2(6.1,8.3)+vec2(t*.5,-t*.62)).xy*.016*wind;
  #endif
  slope *= mix(.12,1.,life)*smoothstep(-.1,.8,inside)/(1.+far*.018);
  float crest = 0.;
  for (int i=0;i<RINGS;i++){
    vec4 r = uRings[i];
    if (r.w <= 0.) continue;
    vec2 o = p-r.xy; float d = length(o)+.001, front = .12+r.z*.62, k = (d-front)/(.1+r.z*.11), age = r.z/RING_LIFE;
    if (abs(k) > 3.) continue;
    float amp = r.w*exp(-k*k)*(1.-age)*(1.-age)/(1.+front*.6);
    slope += o/d*cos(k*4.4)*amp*.2;
    crest += max(sin(k*4.4),0.)*amp;
  }
  vec3 N = normalize(vec3(-slope.x,1.,-slope.y));
  float facing = saturate(dot(N,V));
  float fres = mix(.07,.94, pow(1.-facing,2.3));

  // what the water mirrors, drawn out downwards like a wet brush
  vec2 fwd = normalize(-V.xz+1e-5), side = vec2(-fwd.y,fwd.x);
  vec2 bend = vec2(dot(slope,side)*.55, dot(slope,fwd)*1.5);
  vec4 m = uMirrorAt*vec4(vP,1.); vec2 uv = m.xy/m.w+bend;
  #ifdef WATER_LOW
    vec3 refl = mirrored(uv);
  #else
    float smear = .0035+.012*wind*life;
    vec3 refl = (mirrored(uv)*2.+mirrored(uv+vec2(.0012,smear))+mirrored(uv-vec2(.0012,smear))+mirrored(uv+vec2(-.0016,smear*2.4))+mirrored(uv-vec2(-.0016,smear*2.4)))/6.;
  #endif

  // the water itself: clear at the edge, deep green further out
  float day = max(uSunDir.y,0.);
  vec3 light = uSky*.75+uSun*(.12+.4*day);
  float through = exp(-depth/(uClarity*mix(.45,1.,facing)));
  vec3 body = mix(uShallow,uDeep, smoothstep(.05,1.15,depth+(hand-.5)*.25))*light;
  vec3 over = vec3(0.);
  #ifndef WATER_LOW
    // sunlight gathers into slow wavering lines on a shallow bed
    vec2 q = p*1.5+wn(p*.9+t*.12).xy*.35;
    float net = 1.-abs(wn(q+t*.11).z+wn(q*1.7-t*.13).z-1.)*2.6;
    over += uSun*pow(saturate(net),6.)*.13*smoothstep(.42,.72,wn(p*.45+4.).z)*through*through*smoothstep(.05,.25,depth)*life*day;
  #endif
  // thin, broken light lines that wander along the shore
  float broken = smoothstep(.46,.68, wn(p*1.1+vec2(t*.04,3.)).z*.65+wn(p*5.).z*.35);
  float line = smoothstep(.055,.0,abs(inside-.13))*broken*.42 + smoothstep(.05,.0,abs(inside-.46-lap*2.))*broken*smoothstep(.5,.8,wn(p*.7+9.).z)*.28;
  over += (uSky+uSun*.45)*(line*mix(.35,1.,life)+crest*.16);

  // from far off, water reads by the sky lying on it, or it would melt into the grass
  over += (uSky*.6+uSun*.05)*smoothstep(16.,42.,far)*(.75+wind*.6)*smoothstep(.1,1.6,inside)*mix(.5,1.,life);

  // soft glitter from the sun or moon, and from one warm light
  vec3 glints = vec3(0.);
  float tw = wn(p*31.+t*.9).z*wn(p*43.-t*1.1).z;
  vec3 Ns = normalize(vec3(-slope.x*3.2,1.,-slope.y*3.2));
  float s = saturate(dot(Ns, normalize(V+uSunDir)));
  glints += uSun*(pow(s,420.)*.6+pow(s,90.)*(.03+smoothstep(.46,.66,tw)*.45))*life;
  vec3 G = uGlowAt-vP; float gl = length(G);
  s = saturate(dot(Ns, normalize(V+G/gl)));
  glints += uGlow*(pow(s,140.)*.8+pow(s,34.)*(.12+smoothstep(.42,.6,tw)*.38))/(1.+gl*.03);

  float solid = 1.-(1.-fres)*through;
  // the mirror already carries its own fog; what lies on the surface is fogged as a change to the water beneath it
  vec3 plain = waterAir(body,vP);
  vec3 c = plain*(1.-through)*(1.-fres) + refl*fres + max(waterAir(body+over+glints,vP)-plain,0.);
  float alpha = cover*solid;
  gl_FragColor = vec4(c/max(solid,.02),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*alpha,alpha);
}`

/** Still water for a baked lake: one quad, one material, and a small mirror picture. */
export function createWater(o: WaterOptions) {
  const { lake } = o, hook = o.hook ?? NO_HOOK, ripples = new Ripples(12)
  const half = new Uint16Array(lake.data.length)
  lake.data.forEach((v, i) => (half[i] = THREE.DataUtils.toHalfFloat(v)))
  const map = new THREE.DataTexture(half, lake.size, lake.size, THREE.RGFormat, THREE.HalfFloatType)
  map.magFilter = map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: false })

  const own = {
    uLake: { value: map }, uMirror: { value: mirror.texture }, uMirrorAt: { value: new THREE.Matrix4() },
    uBox: { value: new THREE.Vector3(lake.x, lake.z, lake.half) },
    uShallow: { value: new THREE.Color(o.shallow ?? '#6fa08c') }, uDeep: { value: new THREE.Color(o.deep ?? '#1f6156') },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.4).normalize() }, uSun: { value: new THREE.Color('#fff') }, uSky: { value: new THREE.Color('#cde') },
    uGlowAt: { value: new THREE.Vector3(0, 1e4, 0) }, uGlow: { value: new THREE.Color(0) },
    uRings: { value: ripples.data }, uClock: { value: 0 }, uClarity: { value: o.clarity ?? 0.5 },
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { ...hook.uniforms, ...own }, defines: { RINGS: 12, RING_LIFE: RING_LIFE.toFixed(1) },
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: FRAGMENT.replace('WATER_HOOK', hook.glsl),
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(lake.half * 2, lake.half * 2).rotateX(-Math.PI / 2), material)
  mesh.position.set(lake.x, lake.level, lake.z)

  // ── the mirror: the same view from under the water, low resolution, only what `reflects()`, and not every frame
  let tall = 288, every = 2, frame = 0, fresh = false
  const eye = new THREE.PerspectiveCamera(), at = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4()
  const seen = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(mesh.position, lake.half * 1.2)
  eye.matrixAutoUpdate = true
  eye.layers.set(MIRROR_LAYER)

  function aimMirror(camera: THREE.PerspectiveCamera) {
    const y2 = lake.level * 2
    camera.getWorldPosition(eye.position)
    camera.getWorldDirection(at).add(eye.position)
    up.set(0, 1, 0).transformDirection(camera.matrixWorld)
    eye.position.y = y2 - eye.position.y
    at.y = y2 - at.y
    eye.up.set(-up.x, up.y, -up.z)
    eye.lookAt(at)
    eye.updateMatrixWorld()
    eye.far = camera.far
    const pm = eye.projectionMatrix.copy(camera.projectionMatrix), e = pm.elements
    e[8] *= -1
    e[0] *= 0.88; e[5] *= 0.88 // a little wider than the view, so ripples never reach past its edge
    own.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(pm).multiply(eye.matrixWorldInverse)
    // tilt the near plane onto the water, so nothing below it can show (Lengyel's oblique clipping)
    plane.setComponents(0, 1, 0, -lake.level - 0.01).applyMatrix4(eye.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
    clip.multiplyScalar(2 / clip.dot(q))
    e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w
    eye.projectionMatrixInverse.copy(pm).invert()
  }

  return {
    mesh, material, ripples, mirror,
    /** Sun or moon (direction towards it), sky light, and one warm glow such as a fire. Colours already include brightness. */
    light: { sunDir: own.uSunDir.value, sun: own.uSun.value, sky: own.uSky.value, glowAt: own.uGlowAt.value, glow: own.uGlow.value },
    update(dt: number, time: number) {
      own.uClock.value = time
      ripples.update(dt)
    },
    /** `low` halves the mirror, refreshes it less often and leaves out the finest strokes. */
    setLow(low: boolean) {
      tall = low ? 160 : 288
      every = low ? 5 : 2
      fresh = false
      if (low) material.defines.WATER_LOW = ''
      else delete material.defines.WATER_LOW
      material.needsUpdate = true
    },
    /**
     * Call once before drawing the scene. Redraws the mirror when it is due and the water is in view.
     * `aside` runs around it, to switch anything that should differ in the reflection.
     */
    reflect(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, aside?: (on: boolean) => void) {
      camera.updateMatrixWorld()
      if (!seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball)) { fresh = false; return false }
      if (fresh && ++frame % every) return false
      const wide = Math.round(tall * camera.aspect)
      if (mirror.width !== wide || mirror.height !== tall) mirror.setSize(wide, tall)
      aimMirror(camera)
      const shadows = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget()
      renderer.shadowMap.autoUpdate = false
      aside?.(true)
      renderer.setRenderTarget(mirror)
      renderer.clear()
      renderer.render(scene, eye)
      renderer.setRenderTarget(target)
      aside?.(false)
      renderer.shadowMap.autoUpdate = shadows
      return fresh = true
    },
    dispose() { map.dispose(); mirror.dispose(); material.dispose(); mesh.geometry.dispose() },
  }
}
export type Water = ReturnType<typeof createWater>
