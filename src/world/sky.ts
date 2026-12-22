import * as THREE from 'three'
import { mist } from './mist'

/** t: 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset. */
type Stop = { t: number; top: string; low: string; air: string; sun: string; power: number; fill: number; ground: string }
const STOPS: Stop[] = [
  { t: 0.0, top: '#1a35a4', low: '#3c60d0', air: '#2b4abc', sun: '#6484ff', power: 1.7, fill: 2.0, ground: '#2c48a8' },
  { t: 0.21, top: '#43549c', low: '#a088b8', air: '#7f7ab4', sun: '#b0b4ff', power: 0.5, fill: 2.0, ground: '#4f5890' },
  { t: 0.27, top: '#9ab8dc', low: '#fbd2a8', air: '#ecd0a8', sun: '#ffbd80', power: 3.8, fill: 1.5, ground: '#87856c' },
  { t: 0.36, top: '#9cb8e8', low: '#e9efdc', air: '#c4d8c0', sun: '#fff2de', power: 3.9, fill: 1.2, ground: '#7d9678' },
  { t: 0.62, top: '#9cb8e8', low: '#ecefd8', air: '#c8d8bc', sun: '#fff0d8', power: 3.9, fill: 1.2, ground: '#7d9678' },
  { t: 0.69, top: '#9a9ad8', low: '#ffc88c', air: '#e2ae80', sun: '#ffa055', power: 5.4, fill: 1.35, ground: '#80646c' },
  { t: 0.735, top: '#7a58a4', low: '#ff8a58', air: '#bc6a62', sun: '#ff7a40', power: 6, fill: 2.0, ground: '#64365a' },
  { t: 0.78, top: '#45338c', low: '#c0507c', air: '#5e3478', sun: '#ff5a4a', power: 0.9, fill: 1.8, ground: '#46307c' },
  { t: 0.85, top: '#1f3aa4', low: '#4462cc', air: '#304cb8', sun: '#6484ff', power: 1.4, fill: 2.0, ground: '#2c48a8' },
  { t: 1.0, top: '#1a35a4', low: '#3c60d0', air: '#2b4abc', sun: '#6484ff', power: 1.7, fill: 2.0, ground: '#2c48a8' },
]
const GREY_DAY = new THREE.Color('#aab5bb')
const GREY_NIGHT = new THREE.Color('#2f3b4b')

// colours ready to mix, so that nothing is read from text while playing
const HUES = STOPS.map((s) => ({ top: new THREE.Color(s.top), low: new THREE.Color(s.low), air: new THREE.Color(s.air), sun: new THREE.Color(s.sun), ground: new THREE.Color(s.ground) }))

export class Sky {
  group = new THREE.Group()
  sun = new THREE.DirectionalLight('#fff', 3)
  fill = new THREE.HemisphereLight('#fff', '#888', 1.5)
  /** 0 by day, 1 at night. */
  night = 0
  private top = new THREE.Color()
  private low = new THREE.Color()
  private dir = new THREE.Vector3()
  /** Where the shadows believe the light is. */
  private lit = new THREE.Vector3(0, 1, 0)
  private u = {
    uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uGrey: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() },
    uClear: { value: 0 }, uNight: { value: 0 }, uTime: mist.uTime,
  }

  constructor() {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(420, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, uniforms: this.u,
        vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: /* glsl */ `
          varying vec3 vD; uniform vec3 uTop,uLow,uGrey,uSunDir,uSunCol; uniform float uClear,uNight,uTime;
          float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
          float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
            return mix(mix(h(vec3(i,1)),h(vec3(i+vec2(1,0),1)),f.x),mix(h(vec3(i+vec2(0,1),1)),h(vec3(i+vec2(1,1),1)),f.x),f.y); }
          void main(){
            vec3 d=normalize(vD); float y=max(d.y,0.);
            vec3 c=mix(uLow,uTop,pow(smoothstep(0.,.75,y),.7));
            float s=max(dot(d,uSunDir),0.);
            c+=uSunCol*(pow(s,9.)*.16+pow(s,90.)*.35)*(1.-uNight*.6);
            c=mix(c,mix(vec3(1.,.97,.86),vec3(.93,.95,1.),uNight),smoothstep(.9988,.9992,s));
            vec2 p=d.xz/(d.y+.22)*1.5+uTime*.004;
            float cl=n(p*1.6)*.55+n(p*3.6)*.3+n(p*8.)*.15;
            cl=smoothstep(.52,.78,cl)*smoothstep(.02,.22,d.y);
            c=mix(c,mix(uLow*1.08+.06,uLow*.9,uNight),cl*.75);
            vec3 g=floor(d*150.); float st=step(.9975,h(g))*smoothstep(.05,.3,d.y);
            float tw=.6+.4*sin(uTime*2.+h(g+3.)*40.);
            c+=st*tw*uNight*smoothstep(.75,.1,length(fract(d*150.)-.5))*(1.-cl);
            // the storm's mist still stands around the edge of an awakened region
            float veil=mix(1., smoothstep(.16,-.02,d.y)*.9, uClear);
            c=mix(c,uGrey*(1.+.12*n(d.xz*4.+uTime*.03)*(1.-uClear)),veil);
            gl_FragColor=vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    )
    dome.renderOrder = 9 // after everything solid, so only the sky that shows is painted
    dome.frustumCulled = false
    this.group.add(dome, this.sun, this.sun.target, this.fill)
    const s = this.sun.shadow
    this.sun.castShadow = true
    s.mapSize.set(2048, 2048)
    s.camera.left = s.camera.bottom = -34
    s.camera.right = s.camera.top = 34
    s.camera.near = 1
    s.camera.far = 150
    s.bias = -0.0006
    s.normalBias = 0.09
    s.radius = 8
  }

  update(t: number, clear: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    let i = 0
    while (STOPS[i + 1].t < t) i++
    const a = STOPS[i], b = STOPS[i + 1], from = HUES[i], to = HUES[i + 1], k = (t - a.t) / (b.t - a.t)
    const mix = (x: number, y: number) => x + (y - x) * k
    const col = (o: THREE.Color, x: THREE.Color, y: THREE.Color) => o.lerpColors(x, y, k)

    const ang = (t - 0.25) * Math.PI * 2
    this.dir.set(Math.cos(ang), Math.sin(ang) * 0.56, 0.6).normalize()
    // The light swaps between sun and moon on opposite sides, so it must be out at that moment.
    const swap = THREE.MathUtils.smoothstep(Math.abs(this.dir.y + 0.03), 0, 0.07)
    if (this.dir.y < -0.03) this.dir.multiplyScalar(-1).setZ(0.5).normalize() // the moon
    this.dir.y = Math.max(this.dir.y, 0.13)
    this.dir.normalize()

    this.night = THREE.MathUtils.smoothstep(Math.abs(t - 0.5), 0.235, 0.33)
    col(this.top, from.top, to.top)
    col(this.low, from.low, to.low)
    const grey = mist.uMist.value.copy(GREY_DAY).lerp(GREY_NIGHT, this.night)
    // Once the region wakes, the far mist picks up the colour of the hour.
    grey.lerp(this.low, clear * 0.55)
    col(mist.uAir.value, from.air, to.air)

    col(this.sun.color, from.sun, to.sun)
    this.sun.intensity = mix(a.power, b.power) * (0.22 + 0.78 * clear) * swap
    this.fill.intensity = mix(a.fill, b.fill) * (1.35 - 0.35 * clear)
    this.fill.color.copy(this.top).lerp(this.low, 0.38).lerp(grey, 1 - clear)
    col(this.fill.groundColor, from.ground, to.ground)

    this.u.uTop.value.copy(this.top)
    this.u.uLow.value.copy(this.low)
    this.u.uGrey.value.copy(grey)
    this.u.uSunCol.value.copy(this.sun.color)
    this.u.uSunDir.value.copy(this.dir)
    this.u.uClear.value = clear
    this.u.uNight.value = this.night
    mist.uDusk.value = this.night

    // Snap the shadow camera so shadows do not shimmer while walking. The light itself also moves in
    // small steps, a few centimetres of shadow at a time, so still shadows need not be drawn every frame.
    if (this.lit.angleTo(this.dir) > 0.0065 * this.dir.y * this.dir.y) this.lit.copy(this.dir)
    this.sun.target.position.set(Math.round(focus.x / 2) * 2, Math.round(focus.y / 2) * 2, Math.round(focus.z / 2) * 2)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.lit, 75)
    this.group.children[0].position.copy(camera)
  }
}
