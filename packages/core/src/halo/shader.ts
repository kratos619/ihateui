// The light, as one WebGL 2 fragment shader: colours in OKLab, light added in linear space. Comments stay outside the string:
// what is inside ships to every visitor.
//
// Each ring is a circle tilted in space. Every pixel is taken back into the ring's own plane, so its distance to the ring is a short
// formula and not a chain of line pieces: smooth at any size. One field bends all rings, so they move as one. It is made of Chebyshev
// waves, cos(2a), cos(3a), cos(4a) and cos(6a), along slowly turning axes: they average to zero, so a voice bends the ring without
// pushing it off centre. The hinge, uHead, is what the looks share: the rings touch there, the light pools there, and they fan apart
// on the far side.
import { MAX } from './options.js';

export const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const FRAG = `#version 300 es
precision highp float;
uniform float uPx,uFrom,uR,uLine,uFade,uLight,uGap,uN,uThink,uHead,uSpeak,uLoud,uHalo,uTurn,uGain,uLean,uTilt,uTwist,uWide,uTurns,uSpot,uTail,uInked; uniform int uLook;
uniform vec2 uPulse; uniform vec3 uPtr,uInk,uCol[5],uAx[4]; uniform vec4 uAmp,uM[${MAX}]; uniform vec3 uZ[${MAX}]; uniform vec2 uC[${MAX}];
out vec4 o;
const float TAU=6.2831853;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 lin(vec3 c){ float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z; l=l*l*l;m=m*m*m;s=s*s*s;
return max(vec3(0),vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s)); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 pal(float t){ t=fract(t)*5.; int i=int(t); float f=fract(t); vec3 c=uCol[(i+4)%5]*.5*(1.-f)*(1.-f)+uCol[i%5]*(.5+f-f*f)+uCol[(i+1)%5]*.5*f*f; c.yz*=1.42; c.x-=.05*step(.02,length(c.yz)); return lin(c); }
float line(float x,float w){ x/=w; x*=x; return exp(-x*x); }
float field(vec3 d){ vec4 k=vec4(dot(d,uAx[0]),dot(d,uAx[1]),dot(d,uAx[2]),dot(d,uAx[3])), k2=k*k;
return uAmp.x*(2.*k2.x-1.)+uAmp.y*k.y*(4.*k2.y-3.)+uAmp.z*(8.*k2.z*(k2.z-1.)+1.)+uAmp.w*(((32.*k2.w-48.)*k2.w+18.)*k2.w-1.); }
` +
  // signed distance to ring i, and how near it is to the eye
  `vec2 ring(int i,vec2 p){
vec4 M=uM[i]; vec2 a=p-uC[i], q=vec2(dot(M.xy,a),dot(M.zw,a)); float r=max(length(q),1e-4); vec2 h=q/r;
float g=float(i)*uGap,s=sin(g),c=cos(g); vec3 d=vec3(a/r,dot(uZ[i].xy,h)); d.xy=vec2(c*d.x-s*d.y,s*d.x+c*d.y);
return vec2((r-uR*uZ[i].z*(1.+field(d)))/length(vec2(M.x*h.x+M.z*h.y,M.y*h.x+M.w*h.y)),dot(uZ[i].xy,h));
}
void main(){
vec2 v=(gl_FragCoord.xy-vec2(0,uFrom))/uPx*2.-1., p=v;
float side=clamp(.5+.5*v.x/uR*sign(uLean),0.,1.4);
p.x-=uLean*uR*(.09+.19*side*side); p.y*=1.+.07*abs(uLean)*side;
vec2 to=uPtr.xy-p; p-=to*uPtr.z*exp(-dot(to,to)/(uR*uR*.42));
float len=length(p); if(len<uR*.3){ o=vec4(0); return; }
float ang=atan(p.y,p.x), window=smoothstep(1.,.7,length(v))*smoothstep(.3,.55,len/uR), px=2./uPx, off=ang-uHead;
` +
  // the bright spot at the hinge: a soft pool with a voice, a comet with a tail while thinking. hs is its white part; hot stays when
  // spot is 0, so thinking still reads
  `  float lag=fract(off/TAU), far1=1./(1.+uTail), comet=(1./(1.+uTail*lag*lag)-far1)/(1.-far1)+exp(-pow((1.-lag)/.05,2.)), pool=exp(-8.*(1.-cos(off))), hot=mix(pool,comet,uThink), hs=hot*uSpot;
float at=uTurn+.24*(1.-cos(ang-uTilt)); vec3 ca=pal(at), cb=pal(at+.13), L=vec3(0), G=L; float ink=0.;
` +
  // the answer: soft rings of light leave the ring and fade
  `  float far=len/uR-1.; vec2 a=(far-.08-.44*uPulse)/(.022+.06*uPulse), b=exp(-a*a)*pow(1.-uPulse,vec2(2.6))*smoothstep(0.,.2,uPulse); float wave=(b.x+b.y)*uSpeak*uLoud;
if(uLook==2){
` +
  // mono: two or three lines that pass over and under each other; the one behind stops short of the one in front
  `    float cov[3],gap[3],deep[3],lit[3],A=0.,S=0.,mist=0.;
for(int i=0;i<3;i++){ cov[i]=gap[i]=lit[i]=0.; deep[i]=-9.; if(float(i)>=uN) continue; vec2 e=ring(i,p); float x=abs(e.x),z=clamp(.5+.5*e.y/(length(uZ[i].xy)+.05),0.,1.),w=uLine*mix(.72,1.25,z)*(1.+mix(.35,.8,uThink)*hs);
cov[i]=1.-smoothstep(max(0.,w-px*1.1),w+px*1.1,x); gap[i]=1.-smoothstep(w+uLine*1.5,w+uLine*2.6,x); deep[i]=e.y+(i==0?.07:0.); lit[i]=mix(mix(.58,.92,z),1.,min(1.,hs*1.6))*mix(1.,.74+.4*hot,uThink); mist+=exp(-x/.02)*(.25+hs); }
for(int i=0;i<3;i++){ float hid=1.; for(int j=0;j<3;j++) if(j!=i) hid*=1.-gap[j]*smoothstep(-.012,.012,deep[j]-deep[i]); float k=cov[i]*hid; A+=k; S+=k*lit[i]; }
float al=clamp(min(S,1.)*mix(1.,.94,uLight)+mist*.05*uHalo*mix(1.,.5,uLight)+wave*.18,0.,1.)*uFade*window; o=vec4(srgb(lin(uInk))*al,al); return; }
if(uLook==1){
` +
  // silk: a ribbon with a curved cross-section that turns over on its way round. Where it stands on edge it narrows, and the threads
  // crowd into a bright fold. One bend for all its threads
  `    float e=ring(0,p).x/uR, th=uTwist+ang*uTurns+.55*sin(ang-uHead+.6), c=cos(th), s=sin(th), step1=2./(uN-1.);
float fine=uLine/uR; vec3 front=ca, back=cb;
for(int i=0;i<${MAX};i++){ float f=float(i); if(f>=uN)break; float u=f*step1-1., x=e-uWide*(u*c+.42*(u*u-.33)*s), z=u*s-.42*(u*u-.33)*c;
float face=.5+.5*tanh(3.*(c-.84*u*s)), near=.5+.4*z, sun=.5+.5*cos(th-1.1+u*1.2), thread=line(x,fine*mix(.7,1.15,near)), sheet=exp(-pow(x/(uWide*step1*.85+fine),2.)), rim=pow(abs(u),10.);
vec3 tint=mix(back,front,face); float lit=mix(.5,1.1,near)*mix(.3,1.2,sun*sun)*(1.+1.1*rim);
L+=lit*tint*(thread*.7+sheet*.12); ink+=lit*(thread*.7+sheet*.2); }
float edge=max(0.,abs(e)-uWide*abs(c)), g=exp(-edge/.055)*uHalo; G=mix(ca,cb,.5)*g*.24; ink=ink*1.3+g*.10; L*=2.1;
L+=(L*1.6+dot(L,vec3(.5))*(1.-uLight))*hs;
} else {
` +
  // glass: the glow G is kept apart, so the bright spot is a bright line and not a puff
  `    for(int i=0;i<${MAX};i++){
float f=float(i); if(f>=uN)break; float on=min(1.,uN-f), u=f/max(1.,uN-1.);
vec2 e=ring(i,p); float x=abs(e.x), z=clamp(.5+.5*e.y/(length(uZ[i].xy)+.1),0.,1.), w=uLine*mix(.62,1.2,z)*(1.+.8*hs), split=uLine*.22;
vec3 core=vec3(line(e.x-split,w),line(e.x,w),line(e.x+split,w));
float skin=.34*exp(-x/min(w*1.9,.021)), glow=uHalo*.17*exp(-x/.0265), lit=mix(.5,1.25,z)*on; vec3 tint=lit*pal(at+.16*u);
L+=tint*(core*1.5+skin); G+=tint*glow; glow+=skin; ink+=lit*(core.g+glow*.6);
}
L*=uGain; G*=uGain; ink*=uGain; L+=(L*2.6+dot(L,vec3(.6))*(1.-uLight))*hs;
}
L+=G*(1.+.9*hs); float dim=mix(1.,.66+.9*hot,uThink); L*=dim; ink*=dim*(1.+.8*hs);
L+=(ca+.06)*wave*.16; ink+=wave*mix(.08,.2,uLight);
float power=uFade*window*(.95+.4*uLoud);
vec3 c=L/max(max(L.r,max(L.g,L.b)),1e-4); c=mix(mix(c,c*c,.35)*mix(.86,.66,hs),vec3(.03),uInked); float al=1.-exp(-ink*power*1.7); vec4 day=vec4(clamp(srgb(c),0.,1.)*al,al);
c=srgb(1.-exp(-L*power*1.3)); c=clamp(c+(hash(gl_FragCoord.xy+uHead)-.5)/255.*step(.004,c.g+c.r+c.b),0.,1.);
o=mix(vec4(c,max(c.r,max(c.g,c.b))),day,uLight);
}`;
