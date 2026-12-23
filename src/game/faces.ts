import * as THREE from 'three'
import type { Ring } from './cloth'

export type Expression = {
  brow: { lift: number; tilt: number; arch: number }
  lid: { open: number; tilt: number; low: number }
  mouth: { wide: number; curve: number; open: number }
}
export type Face = {
  rings: Ring[]
  cheek: number
  nose: { y: number; out: number }
  eye: { x: number; y: number; wide: number; high: number; slant: number }
  iris: { r: number; dark: string; light: string }
  lash: { thick: number; wing: number }
  brow: { x: number; y: number; wide: number; thick: number }
  mouth: { y: number; wide: number }
  blush: number
  rest: Expression
}

export const FACES: Record<string, Face> = {
  'round-face': {
    rings: [[0.171, 0.001, 0.001], [0.158, 0.062, 0.062], [0.115, 0.115, 0.115], [0.06, 0.148, 0.148], [0, 0.159, 0.157], [-0.05, 0.157, 0.148, 0.004], [-0.095, 0.141, 0.126, 0.01], [-0.13, 0.109, 0.1, 0.014], [-0.152, 0.071, 0.071, 0.01], [-0.162, 0.054, 0.056, -0.004], [-0.2, 0.05, 0.052, -0.01], [-0.25, 0.058, 0.056, -0.01]],
    cheek: 0.006, nose: { y: -0.036, out: 0.0085 },
    eye: { x: 0.062, y: -0.004, wide: 0.031, high: 0.027, slant: 0.12 },
    iris: { r: 0.0212, dark: '#3a1a63', light: '#b56fe0' }, lash: { thick: 1.4, wing: 1 },
    brow: { x: 0.06, y: 0.043, wide: 0.026, thick: 0.002 },
    mouth: { y: -0.082, wide: 0.0145 }, blush: 0.34,
    rest: { brow: { lift: 0, tilt: 0.02, arch: 0.004 }, lid: { open: 0.95, tilt: 0, low: 0 }, mouth: { wide: 1, curve: 0.001, open: 0 } },
  },
  'long-face': {
    rings: [[0.171, 0.001, 0.001], [0.158, 0.062, 0.062], [0.115, 0.115, 0.115], [0.06, 0.147, 0.148], [0, 0.155, 0.157], [-0.05, 0.144, 0.146, 0.006], [-0.1, 0.119, 0.12, 0.02], [-0.142, 0.085, 0.09, 0.033], [-0.168, 0.058, 0.064, 0.018], [-0.178, 0.054, 0.058, -0.002], [-0.21, 0.056, 0.057, -0.01], [-0.25, 0.062, 0.06, -0.01]],
    cheek: 0, nose: { y: -0.04, out: 0.016 },
    eye: { x: 0.059, y: -0.006, wide: 0.027, high: 0.0205, slant: 0.05 },
    iris: { r: 0.0165, dark: '#3d2013', light: '#b0743c' }, lash: { thick: 1.05, wing: 0 },
    brow: { x: 0.06, y: 0.034, wide: 0.027, thick: 0.0032 },
    mouth: { y: -0.094, wide: 0.024 }, blush: 0.16,
    rest: { brow: { lift: 0.002, tilt: -0.05, arch: 0.004 }, lid: { open: 0.95, tilt: 0, low: 0.05 }, mouth: { wide: 1, curve: 0.0055, open: 0 } },
  },
}

export const EXPRESSIONS = {
  neutral: { brow: { lift: 0, tilt: 0, arch: 0 }, lid: { open: 0, tilt: 0, low: 0 }, mouth: { wide: 0, curve: 0, open: 0 } },
  cross: { brow: { lift: -0.006, tilt: 0.3, arch: -0.002 }, lid: { open: -0.12, tilt: 0.34, low: 0.1 }, mouth: { wide: 0.05, curve: -0.0085, open: 0 } },
} satisfies Record<string, Expression>
export type Mood = keyof typeof EXPRESSIONS

const HEADER = `
  uniform vec4 uEye, uBrow, uMouth; uniform vec3 uCheek, uLid, uFrown, uIrisDark, uIrisLight, uInk, uBrowInk; uniform vec2 uLash; uniform float uIris, uBlink;
  float fill(float d, float soft){ return 1.-smoothstep(-soft, soft, d); }`
const MAIN = `
  vec2 at = vec2(atan(vLocal.x, vLocal.z)*.15, vLocal.y-1.44);
  float soft = max(length(fwidth(vLocal))*.55, .0005);
  if (vLocal.z > .02 && at.y > -.16) {
    vec3 paint = mix(diffuseColor.rgb, vColor.rgb, .75);
    float side = at.x < 0. ? -1. : 1.;
    vec2 warm = vec2(abs(at.x)-.088, at.y-uCheek.y)/vec2(.03,.02);
    paint = mix(paint, paint*vec3(1.02,.52,.5), uCheek.x*exp(-dot(warm,warm)));

    vec2 e = vec2(abs(at.x)-uEye.x, at.y-uEye.y);
    float across = e.x/uEye.z, s = clamp(across,-1.,1.), corner = uEye.w*uCheek.z*s;
    float top = corner+uEye.w*pow(max(0.,1.-pow(abs(s+.08),2.8)),.75)*.96, low = corner-uEye.w*.82*max(0.,1.-s*s*s*s)*(1.-uLid.z);
    float shut = mix(low, top, .22), wake = clamp(uLid.x,0.,1.2)*uBlink;
    top = mix(shut, top, wake)-uLid.y*uEye.w*.75*(1.-s)*(1.-s*s*.6)*uBlink;
    low = mix(shut, low, smoothstep(0.,.6,wake));
    top = max(top, low);
    float seen = fill(max(max(e.y-top, low-e.y), abs(e.x)-uEye.z), soft);
    if (seen > 0.) {
      vec3 ball = vec3(.93,.9,.9);
      vec2 q = vec2(e.x+.0022, e.y-uEye.w*.04)/vec2(uIris, uIris*1.2);
      float r = length(q), blur = soft/uIris;
      vec3 iris = mix(uIrisDark, uIrisLight, smoothstep(.35,-.85,q.y));
      iris = mix(iris, uIrisDark*.55, smoothstep(.74,.96,r)*.8);
      iris = mix(iris, uIrisDark*.3, 1.-smoothstep(.36-blur,.46+blur,length(q-vec2(0.,.08))));
      iris += uIrisLight*.55*(1.-smoothstep(.12,.5,length((q-vec2(0.,-.62))*vec2(.62,1.))));
      ball = mix(ball, iris, 1.-smoothstep(1.-blur,1.+blur,r));
      ball *= mix(vec3(.5,.45,.55), vec3(1.), smoothstep(0.,uEye.w*.55,top-e.y));
      vec2 g = vec2(q.x*side, q.y);
      ball = mix(ball, vec3(1.25), 1.-smoothstep(.22-blur,.26+blur,length(g-vec2(-.34,.36))));
      ball = mix(ball, vec3(1.1), .6*(1.-smoothstep(.08,.16+blur,length(g-vec2(.4,-.42)))));
      paint = mix(paint, ball, seen);
    }
    float ends = smoothstep(-1.1,-.75,across)*smoothstep(.99+.31*uLash.y,.84+.16*uLash.y,across), wing = max(0.,across-.86)*uEye.z*.6*uLash.y;
    float lash = uEye.z*uLash.x*(.045+.085*smoothstep(-1.,.75,across));
    paint = mix(paint, uInk, ends*fill(abs(e.y-top-wing*wake)-lash*ends, soft)*.96);
    float fold = smoothstep(-.95,-.5,across)*smoothstep(1.05,.6,across);
    paint = mix(paint, paint*vec3(.62,.46,.46), .6*fold*wake*fill(abs(e.y-top-uEye.w*.3)-.0005, soft));
    paint = mix(paint, uInk, .5*smoothstep(-.2,.6,across)*smoothstep(1.02,.85,across)*wake*fill(abs(e.y-low)-.0006, soft));

    float b = (abs(at.x)-uBrow.x)/uBrow.z, line = uBrow.y+uFrown.x+uFrown.y*b*uBrow.z+uFrown.z*(1.-b*b);
    float hair = uBrow.w*(1.-.55*smoothstep(-.3,1.,b))*smoothstep(1.06,.8,abs(b));
    paint = mix(paint, uBrowInk, .92*smoothstep(1.06,.9,abs(b))*fill(abs(at.y-line)-hair, soft));

    float m = at.x/uMouth.y;
    if (abs(m) < 1.2) {
      float lip = uMouth.x+uMouth.z*(m*m-.4), chin = lip-uMouth.w*max(0.,1.-m*m), tidy = smoothstep(1.08,.86,abs(m));
      vec3 inner = mix(vec3(.24,.035,.045), vec3(.62,.16,.17), smoothstep(uMouth.w*.35,uMouth.w*.8,lip-at.y));
      paint = mix(paint, inner, tidy*step(.0005,uMouth.w)*fill(max(at.y-lip, chin-at.y), soft));
      paint = mix(paint, paint*vec3(.4,.2,.2), .88*tidy*fill(abs(at.y-lip)-.0017*(1.-.5*m*m), soft));
      paint = mix(paint, paint*vec3(.75,.55,.55), .5*tidy*exp(-pow((at.y-chin+.008)/.0035,2.))*(1.-m*m*.8));
    }
    diffuseColor.rgb = paint;
  }`

export function makeFeatures(blink: { readonly value: number }) {
  const v4 = () => ({ value: new THREE.Vector4() }), v3 = () => ({ value: new THREE.Vector3() }), tint = () => ({ value: new THREE.Color() })
  const uniforms = { uEye: v4(), uBrow: v4(), uMouth: v4(), uCheek: v3(), uLid: v3(), uFrown: v3(), uIrisDark: tint(), uIrisLight: tint(), uInk: tint(), uBrowInk: tint(), uLash: { value: new THREE.Vector2() }, uIris: { value: 0.02 }, uBlink: blink }
  let face = Object.values(FACES)[0], mood: Expression = EXPRESSIONS.neutral
  const lid = new THREE.Vector3(), frown = new THREE.Vector3(), lips = new THREE.Vector4()
  const settle = (k = 1) => {
    const { rest, mouth } = face
    lid.set(rest.lid.open + mood.lid.open, rest.lid.tilt + mood.lid.tilt, rest.lid.low + mood.lid.low)
    frown.set(rest.brow.lift + mood.brow.lift, rest.brow.tilt + mood.brow.tilt, rest.brow.arch + mood.brow.arch)
    lips.set(mouth.y, mouth.wide * (rest.mouth.wide + mood.mouth.wide), rest.mouth.curve + mood.mouth.curve, rest.mouth.open + mood.mouth.open)
    uniforms.uLid.value.lerp(lid, k)
    uniforms.uFrown.value.lerp(frown, k)
    uniforms.uMouth.value.lerp(lips, k)
  }
  return {
    paint: { key: 'face', uniforms, header: HEADER, main: MAIN },
    wear(id: string, hair: string) {
      face = FACES[id]
      const { eye, iris, lash, brow, blush } = face
      uniforms.uLash.value.set(lash.thick, lash.wing)
      uniforms.uEye.value.set(eye.x, eye.y, eye.wide, eye.high)
      uniforms.uBrow.value.set(brow.x, brow.y, brow.wide, brow.thick)
      uniforms.uCheek.value.set(blush, eye.y - 0.044, eye.slant)
      uniforms.uIris.value = iris.r
      uniforms.uIrisDark.value.set(iris.dark)
      uniforms.uIrisLight.value.set(iris.light)
      uniforms.uBrowInk.value.set(hair).multiplyScalar(0.42)
      uniforms.uInk.value.set(iris.dark).multiplyScalar(0.22)
      settle()
    },
    express(e: Expression) { mood = e },
    update(dt: number) { settle(1 - Math.exp(-dt * 12)) },
  }
}
