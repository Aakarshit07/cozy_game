import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { FullScreenQuad, Pass } from 'three/addons/postprocessing/Pass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
const quad = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }))
const DEPTH = /* glsl */ `
  uniform sampler2D tDepth; uniform mat4 uInv; uniform vec2 uNF;
  float farAt(vec2 uv){ return -1./(uInv[2][3]*(texture2D(tDepth,uv).r*2.-1.)+uInv[3][3]); } // the z of viewAt, for a tenth of the work
  vec3 viewAt(vec2 uv){ vec4 p=uInv*vec4(vec3(uv,texture2D(tDepth,uv).r)*2.-1.,1.); return p.xyz/p.w; }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`

/** Draws the world, then adds soft shade where things meet: under eaves, between tiles, at the foot of walls and trees. */
class Contact extends Pass {
  depth: { value: THREE.Texture | null } = { value: null }
  private a = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false })
  private b = this.a.clone()
  private inv = { value: new THREE.Matrix4() }
  private proj = { value: new THREE.Vector2() }
  private px = { value: new THREE.Vector2() }
  private shade: FullScreenQuad
  private blur: FullScreenQuad
  private mix: FullScreenQuad
  private dir = { value: new THREE.Vector2() }
  private src: { value: THREE.Texture | null } = { value: null }
  private col: { value: THREE.Texture | null } = { value: null }
  // Only the world itself needs smoothed edges, so only this target pays for them.
  readonly world = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    super()
    this.depth.value = this.world.depthTexture
    const d = { tDepth: this.depth, uInv: this.inv, uNF: { value: new THREE.Vector2() } }
    this.shade = quad({ ...d, uProj: this.proj, uPx: this.px }, /* glsl */ `
      varying vec2 vUv; uniform vec2 uProj,uPx; ${DEPTH}
      void main(){
        vec3 p=viewAt(vUv);
        if(-p.z>70.){ gl_FragColor=vec4(1.); return; }
        vec3 r=viewAt(vUv+vec2(uPx.x,0.)), l=viewAt(vUv-vec2(uPx.x,0.)), t=viewAt(vUv+vec2(0.,uPx.y)), b=viewAt(vUv-vec2(0.,uPx.y));
        vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;
        vec3 n=normalize(cross(dx,dy));
        float a=ign(gl_FragCoord.xy)*6.283, occ=0.;
        for(int i=0;i<14;i++){
          float f=(float(i)+.5)/14., rad=.05+f*f*1.15; a+=2.39996;
          vec2 o=vec2(cos(a),sin(a))*rad*uProj/-p.z;
          vec3 q=viewAt(vUv+o)-p; float len=length(q);
          occ+=max(dot(n,q)/(len+.001)-.12,0.)*smoothstep(rad*2.2,rad*.6,len);
        }
        gl_FragColor=vec4(vec3(clamp(1.-occ/14.*2.1,0.,1.)),1.);
      }`)
    this.blur = quad({ ...d, tA: this.src, uDir: this.dir }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tA; uniform vec2 uDir; ${DEPTH}
      void main(){ float z=farAt(vUv), s=0., w=0.;
        for(int i=-3;i<=3;i++){ vec2 u=vUv+uDir*float(i); float k=exp(-abs(farAt(u)-z)/(.02*-z+.05))*(1.-abs(float(i))*.18); s+=texture2D(tA,u).r*k; w+=k; }
        gl_FragColor=vec4(vec3(s/w),1.); }`)
    this.mix = quad({ tC: this.col, tA: { value: this.a.texture } }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC,tA;
      void main(){ vec4 c=clamp(texture2D(tC,vUv),0.,50.); float a=texture2D(tA,vUv).r;
        gl_FragColor=vec4(c.rgb*mix(vec3(.32,.26,.36),vec3(1.),a),1.); }`)
  }
  setSize(w: number, h: number) {
    const x = Math.max(1, w >> 1), y = Math.max(1, h >> 1)
    this.world.setSize(w, h)
    this.a.setSize(x, y)
    this.b.setSize(x, y)
    this.px.value.set(1 / x, 1 / y)
  }
  /** Just the world, without the shade. */
  bare(r: THREE.WebGLRenderer) {
    r.setRenderTarget(this.world)
    r.render(this.scene, this.camera)
    this.depth.value = this.world.depthTexture
  }
  render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget) {
    this.bare(r)
    this.inv.value.copy(this.camera.projectionMatrixInverse)
    const e = this.camera.projectionMatrix.elements
    this.proj.value.set(e[0] / 2, e[5] / 2)
    const to = (t: THREE.WebGLRenderTarget, q: FullScreenQuad) => { r.setRenderTarget(t); q.render(r) }
    to(this.a, this.shade)
    this.src.value = this.a.texture
    this.dir.value.set(this.px.value.x, 0)
    to(this.b, this.blur)
    this.src.value = this.b.texture
    this.dir.value.set(0, this.px.value.y)
    to(this.a, this.blur)
    this.col.value = this.world.texture
    to(write, this.mix)
  }
}

/** The lens and the print: miniature focus, soft highlights, sun-faded colour. */
class Finish extends Pass {
  focus = { value: 9 }
  /** How many samples make up the soft distance; 0 keeps everything sharp. */
  taps = { value: 18 }
  private col: { value: THREE.Texture | null } = { value: null }
  private inv = { value: new THREE.Matrix4() }
  private aspect = { value: 1 }
  private q: FullScreenQuad
  constructor(private camera: THREE.PerspectiveCamera, depth: { value: THREE.Texture | null }) {
    super()
    this.q = quad({ tC: this.col, tDepth: depth, uInv: this.inv, uNF: { value: new THREE.Vector2() }, uFocus: this.focus, uTaps: this.taps, uAspect: this.aspect }, /* glsl */ `
      varying vec2 vUv; uniform sampler2D tC; uniform float uFocus,uAspect; uniform int uTaps; ${DEPTH}
      float coc(vec2 u){ float d=-farAt(u); float far=smoothstep(uFocus*1.25,uFocus*4.2,d), near=smoothstep(uFocus*.5,uFocus*.16,d); return max(far*.9,near); }
      vec3 tone(vec3 c){ // gentle shoulder that keeps hue
        float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o;
        float p=max(c.r,max(c.g,c.b)); if(p<.72) return c;
        float d=.28; float np=1.-d*d/(p+d-.72); c*=np/p; float g=1.-1./(.15*(p-np)+1.); return mix(c,vec3(np),g); }
      void main(){
        float me=uTaps>0?coc(vUv):0.; vec3 c=texture2D(tC,vUv).rgb; float w=1.;
        if(me>.02){ float a=ign(gl_FragCoord.xy)*6.283;
          for(int i=0;i<uTaps;i++){ a+=2.39996; vec2 u=vUv+vec2(cos(a)/uAspect,sin(a))*sqrt((float(i)+.5)/float(uTaps))*me*.0082;
            float k=smoothstep(.0,.25,coc(u)+.02); c+=min(texture2D(tC,u).rgb,vec3(4.))*k; w+=k; } }
        c=tone(c/w*1.06);
        c=pow(max(c,0.),vec3(1./2.2));
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,.93);
        c=c*.95+vec3(.04,.036,.046);                       // no pure black anywhere
        c*=mix(vec3(.985,.995,1.03),vec3(1.025,1.005,.965),smoothstep(.2,.8,l)); // cool shade, warm light
        vec2 v=vUv-.5; c*=1.-dot(v,v)*.26;
        gl_FragColor=vec4(c,1.);
      }`)
  }
  setSize(w: number, h: number) { this.aspect.value = w / h }
  render(r: THREE.WebGLRenderer, _w: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    this.col.value = read.texture
    this.inv.value.copy(this.camera.projectionMatrixInverse)
    r.setRenderTarget(null)
    this.q.render(r)
  }
}

export function makeLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  const composer = new EffectComposer(renderer, target)
  const contact = new Contact(scene, camera), finish = new Finish(camera, contact.depth)
  composer.addPass(contact)
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.85, 1.15), size = bloom.setSize.bind(bloom)
  let lens = 2
  bloom.setSize = (w, h) => size(lens > 1 ? w : w / 2, lens > 1 ? h : h / 2)
  composer.addPass(bloom)
  composer.addPass(finish)
  return {
    composer, focus: finish.focus, target: contact.world,
    /** 2: every effect. 1: the same with fewer samples. 0: only the colours, which match the other two. Call before a resize. */
    lens(n: 0 | 1 | 2) {
      lens = n
      finish.taps.value = [0, 10, 18][n]
    },
    draw() {
      if (lens) return composer.render()
      contact.bare(renderer)
      finish.render(renderer, null!, contact.world)
    },
  }
}
