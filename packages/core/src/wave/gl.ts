// WebGL 2: the main pass, the sparks, and a separable Gaussian blur that prepares two blurred
// copies of each picture once per picture, not per frame. Plus the page-wide limit on contexts.
import type { Frame, Uniforms } from './timeline.js';

/* The shaders are the prototype's, unchanged: the owner approved this look. */
const VS = `#version 300 es
in float aZ;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,aZ,1.);}`;

// Shared front: a capsule the shape of the button, whose spine shrinks as it grows into an
// ellipse; K < 1 makes it taller than wide (a dome), K > 1 wider (a sheet), 1 a ring.
const FRONT = `
uniform vec2 uSize,uO,uDir;
uniform float uPx,uK,uS,uR,uT,uSc,uRing,uSwell,uHold;
const float TAU=6.2831853;
`;

const FS: string = `#version 300 es
precision highp float;
${FRONT}
uniform sampler2D uA,uA1,uA2,uB,uB1,uB2;
uniform float uS0,uR0,uE,uGrav,uGlow,uBand,uAmp,uLens,uDisp,uBlur,uNear,uFar,uBlurA,uBlurB,uLead,uTail,uCover;
uniform float uRim,uRimW,uSoft,uClear,uHair,uCorner,uLive,uSame,uLight,uLaunched;
uniform vec3 uPal[5];
out vec4 outColor;

vec3 pal(float u){u=fract(u)*5.;int i=int(u);float f=fract(u);f=f*f*(3.-2.*f);return mix(uPal[i],uPal[(i+1)%5],f);}
vec3 rgbOf(vec3 c){
  float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;
  vec3 v=mat3(4.0767416621,-1.2684380046,-.0041960863,-3.3077115913,2.6097574011,-.7034186147,.2309699292,-.3413193965,1.707614701)*vec3(l*l*l,m*m*m,s*s*s);
  v=clamp(v,0.,1.);
  return mix(v*12.92,1.055*pow(v,vec3(1./2.4))-.055,step(.0031308,v));
}
// One view at a point: sharp, then the near and far Gaussian copies laid over it.
vec3 side(int v,vec2 s,float bn,float bf){
  vec2 uv=clamp(s,vec2(.5/uPx),uSize-.5/uPx)/uSize;
  vec3 c=v==0?textureLod(uA,uv,0.).rgb:textureLod(uB,uv,0.).rgb;
  if(bn>0.)c=mix(c,v==0?textureLod(uA1,uv,0.).rgb:textureLod(uB1,uv,0.).rgb,bn);
  if(bf>0.)c=mix(c,v==0?textureLod(uA2,uv,0.).rgb:textureLod(uB2,uv,0.).rgb,bf);
  return c;
}
// Through the glass: five reads along the bend, red at one end and blue at the other, so the
// edge of a letter turns into a short soft spectrum, never three copies.
const vec3 SPEC[5]=vec3[5](vec3(.55,0.,0.),vec3(.33,.2,0.),vec3(.12,.6,.12),vec3(0.,.2,.33),vec3(0.,0.,.55));
vec3 lensed(int v,vec2 s,vec2 split,float bn,float bf){
  if(dot(split,split)<.0625)return side(v,s,bn,bf);
  vec3 o=vec3(0.);
  for(int i=0;i<5;i++)o+=side(v,s+split*(float(i)*.5-1.),bn,bf)*SPEC[i];
  return o;
}
float box(vec2 p,vec2 b,float r){r=min(r,min(b.x,b.y));vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}

void main(){
  vec2 p=vec2(gl_FragCoord.x,uSize.y*uPx-gl_FragCoord.y)/uPx;
  vec2 rel=p-uO,tn=vec2(-uDir.y,uDir.x);
  vec2 q=vec2(dot(rel,tn),dot(rel,uDir));
  float sx=max(abs(q.x)-uS,0.)/uK;
  float l=max(length(vec2(sx,q.y)),1e-3);
  vec2 g=vec2(sign(q.x)*sx/(uK*l),q.y/l);
  float gn=max(length(g),1e-3);
  vec2 n=(g.x*tn+g.y*uDir)/gn;
  bool ring=uRing>.5;
  float ang=atan(q.y,q.x);
  float w=ring?ang:q.x/(170.*uSc);
  float bend=ring?.6*sin(3.*w+uT*1.6)+.4*sin(5.*w-uT*2.3+1.7):.6*sin(w+uT*1.1)+.4*sin(w*2.1-uT*1.5+1.7);
  float d=(l-uR)*mix(1.,1./gn,exp(-pow((l-uR)/(uLens*1.5),2.)))+uSwell*bend;
  float rl=max(length(rel),1.);
  float held=uHold>0.?smoothstep(uHold*.9,uHold*1.8,rl):1.; // a ring leaves its source unbent
  float steady=uHold>0.?held:smoothstep(0.,uR0*1.2+1.,length(vec2(max(abs(q.x)-uS0,0.),q.y))-uR0); // the button stays whole: the wave leaves it, it doesn't bend it

  // The glass: one broad swell riding the front, shorter ahead of it than behind.
  float lu=d/(uLens*(d>0.?.85:1.5));
  vec2 swell=n*uE*uAmp*exp(-lu*lu)*steady;
  vec2 inward=rel/rl;
  vec2 s=p-swell+inward*uGrav*exp(-rl/(900.*uSc))*steady; // before it leaves, the view leans toward the button
  vec2 split=(swell-inward*uGrav*exp(-rl/(240.*uSc))*steady)*uDisp;
  // Soft focus, strongest at the front, short ahead and long behind.
  float bu=d/(d>0.?uBlurA:uBlurB);
  float br=uE*uBlur*exp(-bu*bu)*steady;
  float bn=smoothstep(0.,1.,br/max(uNear,1e-3)),bf=smoothstep(0.,1.,(br-uNear)/max(uFar-uNear,1e-3));
  float cov=uLaunched>.5?smoothstep(-uCover,uCover,d):1.; // 1 shows the first view, 0 the revealed one; all first until it leaves

  // The canvas paints only what differs from the live page under it.
  float other=uSame>.5?0.:(uLive>.5?cov:1.-cov);
  float own=max(max(smoothstep(.03,.4,length(s-p)),smoothstep(.03,.4,length(split))),max(smoothstep(0.,.6,br),smoothstep(0.,.03,other)));
  vec3 col=vec3(0.);
  if(own>0.){
    if(cov<.999)col=lensed(1,s,split,bn,bf);
    if(cov>.001)col=mix(col,lensed(0,s,split,bn,bf),cov);
  }

  // Light along the front: a short rise ahead, a long soft tail behind, brighter by the edges.
  vec2 c=p-uSize*.5;
  float inset=max(-box(c,uSize*.5,uCorner),0.);
  vec2 lm=ring?vec2(2.,1.):vec2(1.3,.7); // whole turns on a ring, or the left side shows a seam
  float lobes=.5+.5*sin(w*lm.x+uT*1.2)*cos(w*lm.y-uT*.8+1.1);
  float band=0.;
  if(uGlow>0.&&d<uLead){
    if(d>=0.){float k=1.-d/uLead;band=k*k*k*(k*(k*6.-15.)+10.);}
    else band=pow(1.-clamp(-d/(uTail*mix(.6,1.3,lobes)),0.,1.),2.3);
    band*=uGlow*uBand*mix(.6,1.,exp(-inset/(140.*uSc)))*held;
  }
  vec3 lab=pal((ring?ang/TAU:q.x*.001/uSc)+uT*.11+d*.001/uSc); // slow across the front: two or three hues at a time
  lab.x*=mix(1.,.8,uLight); lab.yz*=mix(1.22,1.4,uLight); // deeper and richer on a light page, or it washes out
  lab=mix(lab,vec3(.99,0.,0.),.7*(1.-.5*uLight)*exp(-pow((d+8.*uSc)/(26.*uSc),2.))); // a soft bright edge, not a drawn line

  // The rim: colour that hugs the rounded edge where the wave has been, cleared outward from the button.
  float around=atan(c.y/uSize.y,c.x/uSize.x);
  float thick=max(1.+.45*sin(3.*around+uT*1.1)*sin(2.*around-uT*.7+2.),.25);
  float reached=1.-smoothstep(-uLead*.7,uLead*.5,d);
  float shimmer=.5+.5*sin(uT*3.4-around*4.);
  float rimA=0.,hair=0.;
  if(uRim>0.){
    rimA=exp(-pow(inset/(uRimW*thick),2.))*reached*smoothstep(-uSoft,uSoft,d+(uR-uClear)/gn)*uRim*(.7+.3*shimmer);
    hair=(1.-smoothstep(.75,1.5,inset))*reached*smoothstep(-uSoft,uSoft,d+(uR-uHair)/gn)*uRim*.9*(.55+.45*shimmer);
  }
  vec3 rimLab=pal(around/TAU+uT*.16);
  rimLab.x*=mix(1.,.8,uLight); rimLab.yz*=mix(1.1,1.3,uLight);

  float a=1.-(1.-band)*(1.-rimA);
  float total=1.-(1.-a)*(1.-hair);
  float dith=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  if(total<=.0005){outColor=vec4((col+dith)*own,own);return;}
  vec3 rgb=rgbOf(mix(lab,rimLab,rimA/(rimA+band+1e-4)));
  if(hair>0.){vec3 hc=mix(rgbOf(rimLab),vec3(1.),(.6+.35*shimmer)*(1.-.4*uLight));rgb=(rgb*a*(1.-hair)+hc*hair)/total;}
  // Laid over the views, premultiplied, so it sits as well on the page where the canvas is clear.
  float over=clamp(total+dith*2.,0.,1.);
  outColor=vec4(col*own*(1.-over)+clamp(rgb+dith*2.,0.,1.)*over,1.-(1.-own)*(1.-over));
}`;

// Sparks that gather round the button, then ride the front and fade.
const DOTS_VS = `#version 300 es
precision highp float;
${FRONT}
uniform float uLife,uGather,uFly,uSpan;
in float aZ;
out float vA;
float h(float n){return fract(sin(n*91.3458)*47453.5453);}
void main(){
  float i=float(gl_VertexID);
  float r1=h(i+.31),r2=h(i+1.73),r3=h(i+5.11),r4=h(i+9.97);
  vec2 tn=vec2(-uDir.y,uDir.x);
  bool ring=uRing>.5;
  float tw=.55+.45*sin(uT*(7.+9.*r3)+r4*50.);
  vec2 q;
  if(uFly<.5){
    float a=r1*TAU+uT*(.5+r4);
    q=vec2(cos(a),sin(a))*uSc*(25.+80.*r2)*(1.-.45*uGather)+vec2(uS*(r1*2.-1.)*.9,0.);
    vA=uGather*.9*(.35+.65*r4)*tw;
  }else{
    float rad=uR*mix(.5,1.,sqrt(r2))+30.*uSc*uLife*(r3-.3);
    float tx=(r1*2.-1.)*(uS+uK*rad*.96);
    float ex=max(abs(tx)-uS,0.)/(uK*rad+1e-3);
    q=ring?vec2(cos(r1*TAU),sin(r1*TAU))*rad:vec2(tx,rad*sqrt(max(0.,1.-ex*ex)));
    q.x+=sin(uT*(2.+3.*r4)+r1*40.)*6.*uSc;
    float life=uSpan*(.4+.6*r2);
    vA=(.35+.65*r4)*tw*smoothstep(0.,.08,uLife)*(1.-smoothstep(life*.4,life,uLife));
  }
  vec2 p=uO+q.x*tn+q.y*uDir;
  gl_PointSize=(1.+1.6*r3*r3)*uPx*1.4+1.;
  gl_Position=vec4(p.x/uSize.x*2.-1.,1.-p.y/uSize.y*2.,aZ,1.);
}`;

const DOTS_FS = `#version 300 es
precision highp float;
in float vA;
out vec4 o;
void main(){float d=length(gl_PointCoord-.5)*2.;float c=(1.-smoothstep(.35,1.,d))*vA;o=vec4(vec3(c),c*.5);}`;

// A Gaussian blur, one direction at a time; with uSigma 0 it only copies, reading a mip level
// to shrink the picture first so the kernel stays short.
const BLUR_FS = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uRes,uStep;
uniform float uSigma,uLod;
out vec4 o;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  if(uSigma<=0.){o=textureLod(uTex,uv,uLod);return;}
  float r=ceil(uSigma*3.),ws=0.;vec4 a=vec4(0.);
  for(float i=-16.;i<=16.;i++){if(abs(i)>r)continue;float k=exp(-.5*i*i/(uSigma*uSigma));a+=textureLod(uTex,uv+uStep*i,0.)*k;ws+=k;}
  o=a/ws;
}`;

export interface Renderer {
  /** The canvas it draws on. It moves with the renderer when another wave takes it. */
  readonly canvas: HTMLCanvasElement;
  lost(): boolean;
  /** Takes the picture of view i, and blurs it at each sigma (in device pixels). */
  upload(i: 0 | 1, source: HTMLCanvasElement, sigmas: [number, number]): void;
  /** Draws one frame, then `dots` sparks. Does nothing while a picture is missing. */
  draw(f: Frame, dots: number): void;
  clear(): void;
  /** Gives the context back to the browser. */
  dispose(): void;
}

interface Program {
  p: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
}
interface Target {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

/** A renderer on `canvas`, or null where WebGL 2 is missing. Throws if a shader does not compile. */
export function makeRenderer(canvas: HTMLCanvasElement): Renderer | null {
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const compile = (type: number, src: string): WebGLShader => {
    const s = gl.createShader(type) as WebGLShader;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('a shader did not compile: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const program = (vs: string, fs: string): Program => {
    const p = gl.createProgram() as WebGLProgram;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aZ');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('the shaders did not link: ' + gl.getProgramInfoLog(p));
    const loc = new Map<string, WebGLUniformLocation | null>();
    return {
      p,
      at(n) {
        if (!loc.has(n)) loc.set(n, gl.getUniformLocation(p, n));
        return loc.get(n) as WebGLUniformLocation | null;
      },
    };
  };
  const main = program(VS, FS), dots = program(DOTS_VS, DOTS_FS), blur = program(VS, BLUR_FS);
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(128), gl.STATIC_DRAW); // attribute 0 stays enabled, or Firefox emulates it every draw
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
  const texParams = (min: number) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // A texture to draw into, kept while its size holds.
  const target = (w: number, h: number, old?: Target | null): Target => {
    if (old && old.w === w && old.h === h) return old;
    if (old) {
      gl.deleteTexture(old.tex);
      gl.deleteFramebuffer(old.fb);
    }
    const tex = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
    texParams(gl.LINEAR);
    const fb = gl.createFramebuffer() as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb, w, h };
  };
  // Per view: the sharp picture, then near and far blurred copies.
  const views: { sharp: WebGLTexture; copies: (Target | null)[] }[] = [
    { sharp: gl.createTexture() as WebGLTexture, copies: [null, null] },
    { sharp: gl.createTexture() as WebGLTexture, copies: [null, null] },
  ];
  const loaded = [false, false];
  const scratch = new Map<string, Target>();
  const set = (pr: Program, u: Uniforms) => {
    for (const k in u) {
      const v = u[k], at = pr.at(k);
      if (at === null) continue;
      if (typeof v === 'number') gl.uniform1f(at, v);
      else if (v.length === 2) gl.uniform2fv(at, v);
      else gl.uniform3fv(at, v);
    }
  };
  const pass = (tex: WebGLTexture, into: Target, u: Uniforms) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, into.fb);
    gl.viewport(0, 0, into.w, into.h);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    set(blur, u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  gl.useProgram(main.p);
  ['uA', 'uA1', 'uA2', 'uB', 'uB1', 'uB2'].forEach((n, i) => gl.uniform1i(main.at(n), i));
  gl.useProgram(blur.p);
  gl.uniform1i(blur.at('uTex'), 0);
  return {
    upload(i, source, sigmas) {
      const v = views[i];
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, v.sharp);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      texParams(gl.LINEAR_MIPMAP_LINEAR);
      gl.disable(gl.BLEND);
      gl.useProgram(blur.p);
      sigmas.forEach((sigma, k) => {
        const f = Math.max(1, Math.ceil(sigma / 5)), w = Math.max(1, Math.round(source.width / f)), h = Math.max(1, Math.round(source.height / f));
        const into = (v.copies[k] = target(w, h, v.copies[k]));
        const tmp = target(w, h, scratch.get(w + 'x' + h));
        scratch.set(w + 'x' + h, tmp);
        pass(v.sharp, into, { uRes: [w, h], uSigma: 0, uLod: Math.log2(f) });
        pass(into.tex, tmp, { uRes: [w, h], uSigma: sigma / f, uStep: [1 / w, 0] });
        pass(tmp.tex, into, { uRes: [w, h], uSigma: sigma / f, uStep: [0, 1 / h] });
      });
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      loaded[i] = true;
    },
    draw(f, count) {
      const b = f.same ? 0 : 1;
      if (!loaded[0] || !loaded[b]) return; // a picture is still missing
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);
      gl.useProgram(main.p);
      const a = views[0], v = views[b];
      [a.sharp, a.copies[0]!.tex, a.copies[1]!.tex, v.sharp, v.copies[0]!.tex, v.copies[1]!.tex].forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
      });
      set(main, f.u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (count) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(dots.p);
        set(dots, f.u);
        gl.drawArrays(gl.POINTS, 0, count);
      }
    },
    clear() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dispose() {
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose && !gl.isContextLost()) lose.loseContext();
    },
    canvas,
    lost: () => gl.isContextLost(),
  };
}

/* ---------- The page-wide limit on contexts ---------- */
// Browsers keep about 16 WebGL contexts a page (8 on some phones) and take the oldest away past that;
// WebKit also counts a context given back until it is garbage collected. So at most MAX_GL are made:
// past that, the oldest idle wave hands its context, canvas and all, to the wave that needs one.
// ponytail: more than MAX_GL running at once still make more; share one renderer if that matters.
export const MAX_GL = 8;
/** Something holding a renderer: a wave. */
export interface Holder {
  /** True while it runs: never asked to give then. */
  busy(): boolean;
  /** Hands its renderer over and forgets it. */
  give(): Renderer;
}
const held = new Set<Holder>(); // oldest first

/** `h` holds a renderer and is the newest. */
export function hold(h: Holder): void {
  held.delete(h);
  held.add(h);
}
/** `h` holds no renderer now. */
export function letGo(h: Holder): void {
  held.delete(h);
}
/** With MAX_GL out, the renderer of the oldest idle holder, which leaves; otherwise null, and the caller makes one. */
export function borrow(): Renderer | null {
  if (held.size < MAX_GL) return null;
  for (const h of Array.from(held)) {
    if (h.busy()) continue;
    held.delete(h);
    const r = h.give();
    if (!r.lost()) return r;
  }
  return null;
}
