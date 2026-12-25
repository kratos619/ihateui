// The light, as one WebGL 2 fragment shader: colours in OKLab, light added in linear space, then tone mapped with a
// little grain, so it never shows bands. Comments stay outside the string: what is inside ships to every visitor.
import { BANDS, ROWS } from './options.js';

export const VERT = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const FRAG = `#version 300 es
precision highp float;
` +
  // uFrom is where this light's strip starts, device px; sizes in CSS px from the bottom edge; uFast and uSlow are the voice for the crest and the bloom; uSpot is the
  // thinking light: place -1..1, and speed with the direction as its sign; uRowA and uRowB hold one entry per ridge line
  `uniform vec2 uSize;
uniform float uFrom, uDpr, uTime, uFlow, uRadius, uHost, uRise, uLight, uFade;
uniform float uFast, uSlow;
uniform float uBand[${BANDS}];
uniform float uThink, uSpeak;
uniform vec4 uClear;
uniform vec2 uSpot;
uniform vec4 uRowA[${ROWS}];
uniform vec3 uRowB[${ROWS}];
uniform vec3 uCol[5];
uniform int uLook;
out vec4 o;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return noise(p)*.62+noise(p*2.03+7.1)*.38; }
float gauss(float x){ return exp(-x*x); }
` +
  // distance from the middle, without a corner at 0
  `float away(float u){ return sqrt(u*u+.02)-.14; }
vec3 lin(vec3 c){ float l=c.x+.3963377774*c.y+.2158037573*c.z,m=c.x-.1055613458*c.y-.0638541728*c.z,s=c.x-.0894841775*c.y-1.291485548*c.z;
l=l*l*l;m=m*m*m;s=s*s*s;
return max(vec3(0),vec3(4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s)); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
` +
  // the palette as a loop, blended in OKLab so the in-between colours stay clean
  `vec3 pal(float t){ t=fract(t)*5.; int i=int(t); float f=smoothstep(0.,1.,fract(t)); return lin(mix(uCol[i%5],uCol[(i+1)%5],f)); }
` +
  // the voice across the width: lows in the middle, highs toward the sides
  `float voice(float u){ float a=away(u)*float(${BANDS - 1}),s=0.,w=0.;
for(int i=0;i<${BANDS};i++){ float k=gauss((a-float(i))/1.15); s+=uBand[i]*k; w+=k; } return s/w; }
float bell(float u,float w){ return exp(-pow(abs(u)/w,2.3)); }
float lift(){ return max(uSlow, uThink*.36); }
` +
  // the thinking light: a tight head with a longer tail behind it
  `float spot(float u,float w){ float d=u-uSpot.x, s=abs(uSpot.y);
float back=smoothstep(.05,-.05,d*sign(uSpot.y+1e-4)); return gauss(d/(w*(1.+s*mix(.15,1.1,back)))); }
` +
  // height of the crest above the edge, in rises; while speaking, rings run outward
  `float crest(float u){
float b=bell(u,mix(.36,.66,uSlow));
float still=mix(.7,1.,voice(u))+.14*(noise(vec2(u*2.+3.,uTime*.4))-.5);
float talk=.075*sin(away(u)*8.-uTime*3.4)*b*uSpeak;
return mix(uFast*b*(still*.8+talk),.24*spot(u,.13)*(1.-.3*abs(uSpot.y)),uThink);
}
` +
  // where there is light along the edge: it always dies out before the sides
  `float reach(float u){ return mix(bell(u,mix(.3,.72,uSlow)),spot(u,.17),uThink); }
float hueAt(float u,float y){ return u*mix(.27,.22,uThink)+uFlow+.16*(fbm(vec2(u*1.5+uTime*.05,y*.8-uTime*.12))-.5)-away(u)*.12*uSpeak; }
` +
  // soft light: body under the crest, bloom above it
  `float body(float u,float y,float c){
float k=(.09+.2*lift()), t=max(y-c,0.)/k;
float up=exp(-t*t*.45-t*.35), low=mix(.72,1.,clamp(y/max(c,.02),0.,1.));
float curl=mix(1.,.65+.7*fbm(vec2(u*2.4+uTime*.05,y*.7-uTime*.12)),smoothstep(0.,.5,y));
return (y>c?up:low)*.55*curl*reach(u)*(.2+.8*lift());
}
` +
  // the crest is a soft lit ridge with a hint of colour split above and below
  `vec3 glow(float u,float y,float slope){
float c=crest(u), q=hueAt(u,y), on=reach(u);
vec3 L=pal(q)*body(u,y,c);
float e=(y-c)/sqrt(1.+slope*slope), w=(.045+.035*lift()), sp=w*(.7+.9*uFast);
float a=on*on*smoothstep(.03,.6,lift());
L+=(pal(q+.14)*gauss((e-sp)/(w*1.5))*.4+pal(q-.16)*gauss((e+sp)/(w*1.7))*.36)*a;
L+=mix(pal(q),vec3(1),.42)*gauss(e/w)*a*.55;
return L;
}
` +
  // fine lines, the front one now and each one behind a moment older. Near lines hide far ones. A line that cannot
  // reach a pixel is skipped; a skipped neighbour gives a wrong slope, but only further away than `near`, where nothing is drawn
  `vec3 ridge(float u,float y){
vec3 L=vec3(0); float top=-1., px=1./uRise, near=5.*px;
for(int i=0;i<${ROWS};i++){
float z=float(i)/float(${ROWS - 1}), far=1./(1.+1.5*z);
float x=u/mix(1.,.74,z), ax=away(x), base=.04+.8*(1.-far)-.1*x*x*(1.-.5*z)+.012*sin(x*7.+z*5.+uTime*.5);
vec4 b=uRowA[i]; vec3 h=uRowB[i];
float deep=mix(.16,1.,smoothstep(0.,.5,z))*(1.-.45*smoothstep(.65,1.,z))*.58;
if(base>y+2.*near) break;
if(y>base+max(h.x*1.9,.4)*deep+2.*near) continue;
float hill=b.x*gauss(ax/.17)+b.y*gauss((ax-.23)/.15)*.85+b.z*gauss((ax-.43)/.14)*.62+b.w*gauss((ax-.6)/.13)*.4;
hill*=.42+noise(vec2(x*6.4-uFlow*9.+z*1.3,uTime*.18+z*.8));
float up=(h.x*hill*(1.-h.z)+h.z*.4*gauss((x-h.y)/.15))*deep, yy=base+up;
float sl=dFdx(yy)*uDpr*uRise, dd=abs(y-yy)>near?1.:abs(y-yy)/sqrt(1.+sl*sl);
float side=smoothstep(1.,.55,abs(x)), lit=clamp(up*3.4,0.,1.);
float line=smoothstep(px*(.5+.55*far),px*.1,dd)*step(top,y+px*.6);
float ink=(.1+.26*far*far+.62*lit*(.35+.65*far))*side;
if(line>0.) L+=mix(vec3(.82),pal(hueAt(x,0.)),.25+.5*lit)*line*ink*1.3;
top=max(top,yy);
}
return L;
}
float box(vec2 p,vec2 h,float r){ vec2 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
` +
  // the floor follows the rounded corners, so the light hugs them; the edge of the surface catches a little light; the top
  // quarter stays calm and marked words lose the glare: on a dark surface the luminance behind them has a ceiling at any
  // strength, which keeps dimmed text at 4.5:1 and the colour in place. On a light surface light cannot add, so colour is laid down as tint
  `void main(){
vec2 px=gl_FragCoord.xy-vec2(0,uFrom), p=px/uDpr; float W=uSize.x, hw=W*.5;
vec2 at=p; float cell=clamp(uRise/16.,3.4,5.4);
if(uLook==2) at=(floor(vec2(p.x-hw,p.y)/cell)+.5)*cell+vec2(hw,0.);
float x=at.x-hw, u=x/hw;
float r=min(uRadius,min(hw,uHost*.5)), dx=clamp(abs(x)-(hw-r),0.,r), arc=r-sqrt(max(r*r-dx*dx,0.));
float y=(at.y-min(arc,r*.8))/uRise, slope=dFdx(crest((p.x-hw)/hw))*uDpr*uRise;
vec3 L;
if(uLook==0) L=glow(u,y,slope);
else if(uLook==1) L=ridge(u,y);
else {
vec3 f=glow(u,y,0.); float b=1.-exp(-max(f.r,max(f.g,f.b))*1.7);
float tw=noise(floor(at/cell)*.71+uTime*1.3);
float rad=cell*.4*smoothstep(.05,.85,b*(.76+.44*tw)), d=length(p-at);
vec3 hue=f/max(max(f.r,max(f.g,f.b)),1e-3);
float yy=(p.y-min(arc,r*.8))/uRise;
L=hue*smoothstep(.6,-.6,(d-rad)*uDpr*.8)*smoothstep(.1,.5,rad)*(.4+1.05*b);
L+=pal(hueAt((p.x-hw)/hw,yy))*body((p.x-hw)/hw,yy,crest((p.x-hw)/hw))*.12;
}
float sd=box(vec2(p.x-hw,p.y-uHost*.5),vec2(hw,uHost*.5),r), yy=p.y/uRise, ue=(p.x-hw)/hw;
float rim=smoothstep(1.5,.4,-sd)*exp(-yy*1.7), inner=exp(sd/5.)*exp(-yy*2.6)*.3;
float at2=reach(ue)*(.25+.75*lift())*(uLook==1?.35:1.);
L+=mix(pal(hueAt(ue,0.)),vec3(1),.38)*(rim*.62+inner*.45)*at2;
float top=min(uSize.y,uHost*.74); L*=smoothstep(top,top*.5,p.y)*uFade;
float grain=(hash(px+fract(uTime)*61.)-.5)/255.;
if(uClear.z>0.){ float k=smoothstep(34.,0.,box(p-uClear.xy,uClear.zw,8.)); L/=1.+k*(uLight<.5?38.*dot(L,vec3(.2126,.7152,.0722)):(uLook==1?22.:9.)*max(L.r,max(L.g,L.b))); }
float m=max(L.r,max(L.g,L.b)); grain*=smoothstep(0.,.02,m);
if(uLight<.5){
vec3 c=srgb(1.-exp(-L*1.35)); float a=max(c.r,max(c.g,c.b));
o=vec4(clamp(c+grain*1.6,0.,1.),clamp(a+grain*1.6,0.,1.));
o.rgb=min(o.rgb,o.a);
} else {
float lo=min(L.r,min(L.g,L.b)), white=uLook==2?0.:smoothstep(.5,1.5,lo);
vec3 hue=(L-lo*.55)/max(m-lo*.55,1e-3);
vec3 c=mix(srgb(clamp(hue*(uLight>1.5?.09:.74),0.,1.)),vec3(1),white*.9);
float a=clamp((1.-exp(-m*1.25))*.86+grain*2.,0.,1.);
o=vec4(c*a,a);
}
}`;
