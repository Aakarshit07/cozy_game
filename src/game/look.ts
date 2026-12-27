import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const SHADE = { samples: 10, blur: 3, far: 70 }
const BLUR = { most: 0.0082, least: 0.0016, from: 0.1, to: 0.42 }
const FAR = { from: 2.2, to: 9, near: 20, end: 90, most: 0.42, sky: 380 }
const GLOW = { threshold: 1.15, near: 0.31, halos: [{ width: 10, weight: 0.43 }, { width: 14, weight: 0.57 }, { width: 18, weight: 0.71 }, { width: 22, weight: 0.84 }] }
const EDGE = { least: 0.035, part: 0.1, soften: 0.5, strides: [1, 2.5, 4.5, 7, 11] }
const GAIN = { full: 1.06, packed: 1.066 }

type Slot = { value: THREE.Texture | null }
const slot = (): Slot => ({ value: null })
const n = (x: number) => x.toFixed(5)
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
const quad = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
  new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false }))
const canvas = (options: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...options })
const DEPTH = `
  uniform sampler2D tDepth; uniform mat4 uInv;
  float farAt(vec2 uv){ return -1./(uInv[2][3]*(texture2D(tDepth,uv).r*2.-1.)+uInv[3][3]); }
  vec3 viewAt(vec2 uv){ vec4 p=uInv*vec4(vec3(uv,texture2D(tDepth,uv).r)*2.-1.,1.); return p.xyz/p.w; }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`
const FOCUS = `
  uniform float uFocus;
  float coc(float z){ float d=-z; float far=smoothstep(max(uFocus*${n(FAR.from)},${n(FAR.near)}),max(uFocus*${n(FAR.to)},${n(FAR.end)}),d)*step(d,${n(FAR.sky)}), near=smoothstep(uFocus*.5,uFocus*.16,d); return max(far*${n(FAR.most)},near); }
  float weight(float c){ return smoothstep(0.,.25,c+.02); }`
const TINT = 'vec3 shaded(vec3 c, float a){ return clamp(c,0.,50.)*mix(vec3(.32,.26,.36),vec3(1.),a); }'

type View = { depth: Slot; color: Slot; inv: THREE.IUniform<THREE.Matrix4>; focus: THREE.IUniform<number>; half: THREE.IUniform<THREE.Vector2> }
type To = (target: THREE.WebGLRenderTarget | null, q: FullScreenQuad) => void

function makeShade({ depth, inv, half }: View) {
  const a = canvas({ format: THREE.RGFormat }), b = a.clone(), from = slot(), proj = { value: new THREE.Vector2() }, dir = { value: new THREE.Vector2() }
  const shade = quad({ tDepth: depth, uInv: inv, uProj: proj, uPx: half }, `
    uniform vec2 uProj,uPx; ${DEPTH}
    void main(){
      vec3 p=viewAt(vUv);
      if(-p.z>${n(SHADE.far)}){ gl_FragColor=vec4(1.,p.z,0.,1.); return; }
      vec3 r=viewAt(vUv+vec2(uPx.x,0.)), l=viewAt(vUv-vec2(uPx.x,0.)), t=viewAt(vUv+vec2(0.,uPx.y)), b=viewAt(vUv-vec2(0.,uPx.y));
      vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l, dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;
      vec3 n=normalize(cross(dx,dy));
      float a=ign(gl_FragCoord.xy)*6.283, occ=0.;
      for(int i=0;i<${SHADE.samples};i++){
        float f=(float(i)+.5)/${n(SHADE.samples)}, rad=.05+f*f*1.15; a+=2.39996;
        vec3 q=viewAt(vUv+vec2(cos(a),sin(a))*rad*uProj/-p.z)-p; float len=length(q);
        occ+=max(dot(n,q)/(len+.001)-.12,0.)*smoothstep(rad*2.2,rad*.6,len);
      }
      gl_FragColor=vec4(clamp(1.-occ/${n(SHADE.samples)}*2.1,0.,1.),p.z,0.,1.);
    }`)
  const blur = quad({ tA: from, uDir: dir }, `
    uniform sampler2D tA; uniform vec2 uDir;
    void main(){ vec2 me=texture2D(tA,vUv).rg; float s=me.r, w=1.;
      for(int i=1;i<=${SHADE.blur};i++) for(int j=-1;j<=1;j+=2){ vec2 q=texture2D(tA,vUv+uDir*float(i*j)).rg; float k=exp(-abs(q.g-me.g)/(.02*-me.g+.05))*(1.-float(i)*.18); s+=q.r*k; w+=k; }
      gl_FragColor=vec4(s/w,me.g,0.,1.); }`)
  return {
    size(w: number, h: number) { a.setSize(w, h); b.setSize(w, h) },
    draw(to: To, camera: THREE.PerspectiveCamera) {
      const e = camera.projectionMatrix.elements
      proj.value.set(e[0] / 2, e[5] / 2)
      to(a, shade)
      from.value = a.texture
      dir.value.set(half.value.x, 0)
      to(b, blur)
      from.value = b.texture
      dir.value.set(0, half.value.y)
      to(a, blur)
      return a.texture
    },
  }
}

function makeBlur({ depth, color, inv, focus, half }: View, shade: Slot) {
  const small = canvas(), soft = canvas(), taps = { value: 12 }, aspect = { value: 1 }
  const shrink = quad({ tC: color, tA: shade, tDepth: depth, uInv: inv, uFocus: focus, uPx: half }, `
    uniform sampler2D tC,tA; uniform vec2 uPx; ${DEPTH} ${FOCUS} ${TINT}
    void main(){ vec2 h=uPx*.25, k=vec2(h.x,-h.y);
      float w=weight(min(min(coc(farAt(vUv+h)),coc(farAt(vUv-h))),min(coc(farAt(vUv+k)),coc(farAt(vUv-k)))));
      gl_FragColor=vec4(shaded(texture2D(tC,vUv).rgb,texture2D(tA,vUv).r)*w,w); }`)
  const spread = quad({ tC: { value: small.texture }, tDepth: depth, uInv: inv, uFocus: focus, uTaps: taps, uAspect: aspect }, `
    uniform sampler2D tC; uniform int uTaps; uniform float uAspect; ${DEPTH} ${FOCUS}
    void main(){ vec4 sum=texture2D(tC,vUv); float a=ign(gl_FragCoord.xy)*6.283, r=max(coc(farAt(vUv))*${n(BLUR.most)},${n(BLUR.least)});
      for(int i=0;i<uTaps;i++){ a+=2.39996;
        vec4 q=texture2D(tC,vUv+vec2(cos(a)/uAspect,sin(a))*sqrt((float(i)+.5)/float(uTaps))*r);
        sum+=vec4(min(q.rgb,vec3(4.)*q.a),q.a); }
      gl_FragColor=vec4(sum.rgb/sum.a,1.); }`)
  return {
    taps, small: small.texture,
    size(w: number, h: number) { small.setSize(w, h); soft.setSize(w, h); aspect.value = w / h },
    draw(to: To) { to(small, shrink); to(soft, spread); return soft.texture },
  }
}

function makeGlow(source: THREE.Texture) {
  const bright = canvas(), sum = canvas(), px = { value: new THREE.Vector2() }
  const pick = quad({ tC: { value: source } }, `
    uniform sampler2D tC;
    vec3 lit(ivec2 p){ vec4 t=texelFetch(tC,p,0); vec3 c=t.rgb/t.a; return c*smoothstep(${n(GLOW.threshold)},${n(GLOW.threshold + 0.01)},dot(c,vec3(.2126,.7152,.0722))); }
    void main(){ ivec2 p=ivec2(gl_FragCoord.xy)*2; gl_FragColor=vec4((lit(p)+lit(p+ivec2(1,0))+lit(p+ivec2(0,1))+lit(p+ivec2(1,1)))*.25,1.); }`)
  const halos = GLOW.halos.map(({ width }) => {
    const a = canvas(), b = canvas(), from = slot(), dir = { value: new THREE.Vector2() }, sigma = width / 3
    const at = (i: number) => (i < width ? (0.39894 * Math.exp((-0.5 * i * i) / (sigma * sigma))) / sigma : 0)
    const pairs = Array.from({ length: width >> 1 }, (_, i) => { const p = at(i * 2 + 1), q = at(i * 2 + 2); return `c+=pair(${n((p * (i * 2 + 1) + q * (i * 2 + 2)) / (p + q))})*${n(p + q)};` })
    const q = quad({ tC: from, uDir: dir }, `
      uniform sampler2D tC; uniform vec2 uDir;
      vec3 pair(float d){ return texture2D(tC,vUv+uDir*d).rgb+texture2D(tC,vUv-uDir*d).rgb; }
      void main(){ vec3 c=texture2D(tC,vUv).rgb*${n(at(0))}; ${pairs.join(' ')} gl_FragColor=vec4(c,1.); }`)
    return { a, b, from, dir, q }
  })
  const add = quad({ tC: { value: bright.texture }, uPx: px, ...Object.fromEntries(halos.map((h, i) => [`tH${i}`, { value: h.b.texture }])) }, `
    uniform sampler2D tC,${halos.map((_, i) => `tH${i}`).join()}; uniform vec2 uPx;
    void main(){ vec2 h=uPx*.5, k=vec2(h.x,-h.y);
      vec3 c=(texture2D(tC,vUv+h).rgb+texture2D(tC,vUv-h).rgb+texture2D(tC,vUv+k).rgb+texture2D(tC,vUv-k).rgb)*${n(GLOW.near / 4)};
      ${GLOW.halos.map(({ weight }, i) => `c+=texture2D(tH${i},vUv).rgb*${n(weight)};`).join(' ')}
      gl_FragColor=vec4(c,1.); }`)
  return {
    size(w: number, h: number) {
      let x = Math.max(1, w >> 1), y = Math.max(1, h >> 1)
      px.value.set(1 / x, 1 / y)
      bright.setSize(x, y)
      sum.setSize(x, y)
      for (const { a, b } of halos) {
        a.setSize(x, y)
        b.setSize(x, y)
        x = Math.max(1, x >> 1)
        y = Math.max(1, y >> 1)
      }
    },
    draw(to: To) {
      to(bright, pick)
      let last = bright
      for (const { a, b, from, dir, q } of halos) {
        from.value = last.texture
        dir.value.set(1 / a.width, 0)
        to(a, q)
        from.value = a.texture
        dir.value.set(0, 1 / a.height)
        to(b, q)
        last = b
      }
      to(sum, add)
      return sum.texture
    },
  }
}

const makeFinish = ({ depth, color, inv, focus, half }: View, gain: number, soft: { on: THREE.IUniform<boolean>; shade: Slot; blur: Slot; glow: Slot }) =>
  quad({ tC: color, tDepth: depth, uInv: inv, uFocus: focus, uPx: half, uSoft: soft.on, uGain: { value: gain }, tA: soft.shade, tB: soft.blur, tG: soft.glow }, `
    uniform sampler2D tC,tA,tB,tG; uniform bool uSoft; uniform float uGain; uniform vec2 uPx; ${DEPTH} ${FOCUS} ${TINT}
    vec3 tone(vec3 c){
      float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o;
      float p=max(c.r,max(c.g,c.b)); if(p<.72) return c;
      float d=.28; float np=1.-d*d/(p+d-.72); c*=np/p; float g=1.-1./(.15*(p-np)+1.); return mix(c,vec3(np),g); }
    void main(){
      vec3 c=texture2D(tC,vUv).rgb;
      if(uSoft){
        float me=coc(farAt(vUv));
        if(me>.02&&me<${n(BLUR.to)}){ float w=1.; vec2 o=vec2(.35,.6);
          for(int i=0;i<4;i++){ vec2 u=vUv+o*vec2(uPx.x/uPx.y,1.)*me*${n(BLUR.most)}; float k=weight(coc(farAt(u))); c+=min(texture2D(tC,u).rgb,vec3(4.))*k; w+=k; o=vec2(-o.y,o.x); }
          c/=w; }
        c=mix(shaded(c,texture2D(tA,vUv).r),texture2D(tB,vUv).rgb,smoothstep(${n(BLUR.from)},${n(BLUR.to)},me))+texture2D(tG,vUv).rgb;
        if(me>.02) c=min(c,vec3(4.));
      }
      c=tone(c*uGain);
      c=pow(max(c,0.),vec3(1./2.2));
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,.93);
      c=c*.95+vec3(.04,.036,.046);
      c*=mix(vec3(.985,.995,1.03),vec3(1.025,1.005,.965),smoothstep(.2,.8,l));
      vec2 v=vUv-.5; c*=1.-dot(v,v)*.26;
      gl_FragColor=vec4(c,1.);
    }`)

const makeEdges = (picture: THREE.Texture, px: THREE.IUniform<THREE.Vector2>) => quad({ tC: { value: picture }, uPx: px }, `
  uniform sampler2D tC; uniform vec2 uPx;
  const float STRIDES[${EDGE.strides.length}]=float[](${EDGE.strides.map(n).join()});
  float light(vec2 uv){ return dot(texture2D(tC,uv).rgb,vec3(.3,.59,.11)); }
  float at(float x,float y){ return light(vUv+vec2(x,y)*uPx); }
  vec2 walk(vec2 from,vec2 along,float edge,float stop){ vec2 r=vec2(STRIDES[${EDGE.strides.length - 1}],0.);
    for(int i=0;i<${EDGE.strides.length};i++){ r.y=light(from+along*STRIDES[i])-edge; if(abs(r.y)>=stop){ r.x=STRIDES[i]; break; } }
    return r; }
  void main(){
    vec4 me=texture2D(tC,vUv);
    float m=dot(me.rgb,vec3(.3,.59,.11)), n=at(0.,1.), s=at(0.,-1.), e=at(1.,0.), w=at(-1.,0.);
    float hi=max(m,max(max(n,s),max(e,w))), span=hi-min(m,min(min(n,s),min(e,w)));
    if(span<max(${n(EDGE.least)},hi*${n(EDGE.part)})){ gl_FragColor=vec4(me.rgb,1.); return; }
    float ne=at(1.,1.), nw=at(-1.,1.), se=at(1.,-1.), sw=at(-1.,-1.);
    float soft=smoothstep(0.,1.,abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/span); soft*=soft*${n(EDGE.soften)};
    bool level=abs(n+s-2.*m)*2.+abs(ne+se-2.*e)+abs(nw+sw-2.*w)>=abs(e+w-2.*m)*2.+abs(ne+nw-2.*n)+abs(se+sw-2.*s);
    vec2 across=level?vec2(0.,uPx.y):vec2(uPx.x,0.), along=level?vec2(uPx.x,0.):vec2(0.,uPx.y);
    float a=level?n:e, b=level?s:w;
    if(abs(b-m)>abs(a-m)){ across=-across; a=b; }
    float edge=(m+a)*.5, stop=abs(a-m)*.25;
    vec2 p=walk(vUv+across*.5,along,edge,stop), q=walk(vUv+across*.5,-along,edge,stop), end=p.x<q.x?p:q;
    float line=(end.y<0.)==(m<edge)?0.:.5-end.x/(p.x+q.x);
    gl_FragColor=vec4(texture2D(tC,vUv+across*max(line,soft)).rgb,1.);
  }`)

export function makeLook(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const packed = renderer.extensions.has('EXT_color_buffer_float'), light = packed ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType }
  const world = new THREE.WebGLRenderTarget(4, 4, { ...light, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  const picture = canvas({ type: THREE.UnsignedByteType }), whole = { value: new THREE.Vector2() }, size = new THREE.Vector2()
  const view: View = { depth: { value: world.depthTexture }, color: { value: world.texture }, inv: { value: new THREE.Matrix4() }, focus: { value: 9 }, half: { value: new THREE.Vector2() } }
  const soft = { on: { value: true }, shade: slot(), blur: slot(), glow: slot() }
  const shade = makeShade(view), blur = makeBlur(view, soft.shade), glow = makeGlow(blur.small), finish = makeFinish(view, packed ? GAIN.packed : GAIN.full, soft), edges = makeEdges(picture.texture, whole)
  let filtered = true, warm = false
  const to: To = (target, q) => { renderer.setRenderTarget(target); q.render(renderer) }
  return {
    focus: view.focus, target: world,
    fit() {
      const { x, y } = renderer.getDrawingBufferSize(size), w = Math.max(1, x >> 1), h = Math.max(1, y >> 1)
      world.setSize(x, y)
      picture.setSize(x, y)
      whole.value.set(1 / x, 1 / y)
      view.half.value.set(1 / w, 1 / h)
      for (const part of [shade, blur, glow]) part.size(w, h)
    },
    smooth(samples: number, filter: boolean) {
      filtered = filter
      if (world.samples === samples) return
      world.dispose()
      world.samples = samples
    },
    lens(taps: number) {
      soft.on.value = world.resolveDepthBuffer = taps > 0
      blur.taps.value = taps
      if (!taps) soft.shade.value = soft.blur.value = soft.glow.value = null
    },
    draw() {
      renderer.setRenderTarget(world)
      renderer.render(scene, camera)
      if (soft.on.value) {
        view.inv.value.copy(camera.projectionMatrixInverse)
        soft.shade.value = shade.draw(to, camera)
        soft.blur.value = blur.draw(to)
        soft.glow.value = glow.draw(to)
      }
      if (!warm) to(null, finish)
      warm = true
      to(filtered ? picture : null, finish)
      if (filtered) to(null, edges)
    },
  }
}
