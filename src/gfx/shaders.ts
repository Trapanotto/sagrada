const head = '#version 300 es\nprecision highp float;\nprecision highp int;\n'

const attributes = `
layout(location=0) in vec3 aPosition;
layout(location=1) in uint aKind;
layout(location=2) in float aRed;
layout(location=3) in vec2 aNormal;
layout(location=4) in vec2 aRest;
layout(location=5) in vec4 aLight;
uniform vec4 uNode; // corner and span of the cell
uniform mat4 uView;
uniform vec3 uEye;
vec3 octahedral(vec2 e){
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
  return normalize(n);
}`

const leafQuad = `
uniform float uTime;
uniform float uWind;
vec2 corner(){ int c=int(aKind)&3; return vec2(c==1||c==2?1.:-1.,c>1?1.:-1.); }
/** Leaf clusters turn towards the eye. A fixed roll keeps neighbours apart. */
vec3 spread(vec3 p,vec3 eye,out vec3 uv){
  int k=int(aKind); bool reed=(k&16)!=0; float layer=reed?4.:float((k>>2)&3);
  vec2 q=corner(); uv=vec3(q*.5+.5,layer); uv.y=1.-uv.y;
  float size=aLight.z*4.;
  vec3 f=normalize(eye-p); vec3 r=normalize(vec3(f.z,0.,-f.x)+vec3(1e-4,0.,0.)); vec3 u=cross(f,r);
  float s=sin(uTime*1.3+p.x*.6+p.z*.5)+.5*sin(uTime*2.9+p.x*1.7+p.y);
  if(reed){ u=vec3(0.,1.,0.); p.xz+=q.y>0.?vec2(.05,.03)*s*uWind*size:vec2(0.); }
  else { float a=fract(dot(p,vec3(3.7,5.1,7.3)))*6.283+.09*s*uWind; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; p+=vec3(.035,.016,.03)*s*uWind*min(p.y*.2,1.); }
  return p+(r*q.x+u*q.y)*size;
}`

/** One look at a shadow map. Some systems, the iPhone simulator among them, cannot compare in the sampler. */
const look = (compare: boolean) => compare
  ? 'float look(highp sampler2DShadow s,vec3 c){ return texture(s,c); }\n'
  : `float look(highp sampler2D s,vec3 c){ vec2 u=c.xy*vec2(textureSize(s,0))-.5,f=fract(u); ivec2 i=ivec2(floor(u));
  vec4 d=step(vec4(c.z),vec4(texelFetch(s,i,0).r,texelFetch(s,i+ivec2(1,0),0).r,texelFetch(s,i+ivec2(0,1),0).r,texelFetch(s,i+ivec2(1,1),0).r)); return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y); }\n`
const map = (compare: boolean) => (compare ? 'sampler2DShadow' : 'sampler2D')

/** Sun visibility and the colour it picks up on its way through the windows. */
const shadow = (taps: number, cascade: boolean, compare: boolean) => look(compare) + `
uniform highp ${map(compare)} uShadow;
uniform sampler2D uTint;
uniform mat4 uSunView;
uniform float uTexel;
${cascade ? `uniform highp ${map(compare)} uShadowNear;
uniform sampler2D uTintNear;
uniform mat4 uSunNear;` : ''}
vec3 tintOf(vec4 t,float z){ return z>t.a+.004?t.rgb*t.rgb*1.35:vec3(1.); }
vec3 sunlight(vec3 p,vec3 n,float dither){
  ${cascade ? `vec3 c=(uSunNear*vec4(p+n*.035,1.)).xyz;
  vec2 e=abs(c.xy*2.-1.); float m=max(e.x,e.y);
  if(m<.97&&c.z<1.){
    float s=0.; float r=1.25/2048.;
    ${taps > 4 ? `float a=dither*6.283; mat2 q=mat2(cos(a),sin(a),-sin(a),cos(a));
    const vec2 disk[8]=vec2[8](vec2(-.33,.72),vec2(.62,.6),vec2(-.8,-.1),vec2(.13,.1),vec2(.86,-.24),vec2(-.45,-.7),vec2(.3,-.82),vec2(-.1,-.35));
    for(int i=0;i<8;i++) s+=look(uShadowNear,vec3(c.xy+q*disk[i]*r*1.7,c.z-.0002)); s*=.125;` : `s=(look(uShadowNear,vec3(c.xy+vec2(-.5,-.5)*r,c.z-.0003))+look(uShadowNear,vec3(c.xy+vec2(.5,-.5)*r,c.z-.0003))+look(uShadowNear,vec3(c.xy+vec2(-.5,.5)*r,c.z-.0003))+look(uShadowNear,vec3(c.xy+vec2(.5,.5)*r,c.z-.0003)))*.25;`}
    if(s<=0.) return vec3(0.);
    return s*tintOf(texture(uTintNear,c.xy),c.z);
  }` : ''}
  vec3 w=(uSunView*vec4(p+n*uTexel*1.6,1.)).xyz;
  if(any(greaterThan(abs(w-.5),vec3(.5)))) return vec3(1.);
  float z=w.z-.0006;
  ${taps > 1 ? `float r=.0004; float v=(look(uShadow,vec3(w.xy+vec2(-r,-r),z))+look(uShadow,vec3(w.xy+vec2(r,-r),z))+look(uShadow,vec3(w.xy+vec2(-r,r),z))+look(uShadow,vec3(w.xy+vec2(r,r),z)))*.25;` : `float v=look(uShadow,vec3(w.xy,z));`}
  if(v<=0.) return vec3(0.);
  return v*tintOf(texture(uTint,w.xy),w.z);
}`

const lights = `
uniform vec3 uSun,uSunColour,uSky,uGround,uEast,uWest,uLamp,uZenith,uHorizon;
uniform float uExposure,uNight;
vec3 heaven(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHorizon,uZenith,1.-exp(-h*3.4));
  float s=max(dot(d,uSun),0.);
  c+=uSunColour*(.022*pow(s,6.)+.05*pow(s,48.));
  return d.y<0.?mix(c,uHorizon*.55,min(1.,-d.y*5.)):c;
}
vec3 haze(vec3 c,vec3 d,float r){
  float a=1.-exp(-r*r*.8e-6-r*.00018);
  return mix(c,heaven(vec3(d.x,max(d.y*.4,.02),d.z)),a);
}
vec3 film(vec3 x){ // filmic curve with gentle shoulders
  x*=uExposure; x=max(vec3(0.),x);
  x=mix(vec3(dot(x,vec3(.2627,.678,.0593))),x,1.04);
  vec3 a=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
  // Bright colours drift towards white instead of clipping to pure hues.
  float m=max(x.r,max(x.g,x.b)); a=mix(a,vec3(1.),smoothstep(2.5,14.,m)*.75);
  return pow(clamp(a,0.,1.),vec3(1./2.2));
}
float grain(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`

const finish = (hdr: boolean) => hdr
  ? 'vec4 finish(vec3 c){ return vec4(min(c,vec3(60.)),1.); }'
  : 'vec4 finish(vec3 c){ return vec4(film(c)+(grain(gl_FragCoord.xy)-.5)/255.,1.); }'

export interface Features { hdr: boolean; taps: number; cascade: boolean; relief: boolean; gloss: boolean; mirror: boolean; compare: boolean }

export const solidVertex = head + attributes + `
uniform vec4 uSurface[44];
out vec3 vPoint; out vec3 vNormal; out vec3 vColour; out vec4 vLight;
flat out vec4 vA; flat out vec4 vB;
void main(){
  vec3 p=aPosition*uNode.w+uNode.xyz;
  vPoint=p; vNormal=octahedral(aNormal); vColour=vec3(aRed,aRest); vColour*=vColour;
  vLight=aLight*aLight*vec4(1.,.35,.35,2.);
  int k=int(aKind); vA=uSurface[k*2]; vB=uSurface[k*2+1];
  gl_Position=uView*vec4(p,1.);
}`

export const solidFragment = (f: Features) => head + `
precision highp sampler2DArray;
in vec3 vPoint; in vec3 vNormal; in vec3 vColour; in vec4 vLight;
flat in vec4 vA; flat in vec4 vB;
uniform vec3 uEye; uniform sampler2DArray uScan; uniform float uLevel; uniform float uIndoors;
${f.mirror ? 'uniform sampler2D uMirror; uniform vec4 uScreen; uniform float uClip;' : ''}
out vec4 colour;
${lights}${shadow(f.taps, f.cascade, f.compare)}${finish(f.hdr)}
void main(){
  ${f.mirror ? 'if(vPoint.y<uClip) discard;' : ''}
  vec3 n=normalize(vNormal); vec3 toEye=uEye-vPoint; float far=length(toEye); vec3 v=toEye/far;
  // Which side is seen follows from the surface itself. gl_FrontFacing is reversed in some Safari versions and in mirrors.
  vec3 px=dFdx(vPoint),py=dFdy(vPoint),side=cross(px,py); if(dot(side,toEye)*dot(side,n)<0.) n=-n;
  vec3 g=n, a=abs(n); vec2 uv; vec3 t,b;
  if(a.y>.72){ uv=vPoint.xz; t=vec3(1.,0.,0.); b=vec3(0.,0.,-1.); }
  else if(a.x>a.z){ uv=vPoint.zy; t=vec3(0.,0.,1.); b=vec3(0.,1.,0.); }
  else { uv=vPoint.xy; t=vec3(1.,0.,0.); b=vec3(0.,1.,0.); }
  vec2 dx=a.y>.72?px.xz:a.x>a.z?px.zy:px.xy, dy=a.y>.72?py.xz:a.x>a.z?py.zy:py.xy;
  uv.y=-uv.y; dx.y=-dx.y; dy.y=-dy.y;
  vec3 scan=textureGrad(uScan,vec3(uv*vA.y,vA.x),dx*vA.y,dy*vA.y).rgb;
  float rough=vA.z;
  vec3 base=vColour*mix(1.,scan.b*2.,vB.y);
  ${f.relief ? `float near=1.-smoothstep(18.,60.,far);
  if(near>0.){
    vec3 fine=textureGrad(uScan,vec3(uv*vA.y*3.7+.37,vA.x),dx*vA.y*3.7,dy*vA.y*3.7).rgb;
    base*=mix(1.,.62+fine.b*.76,vB.y*near*.55);
    vec2 r=(scan.rg-.5)*2.+(fine.rg-.5)*near; n=normalize(n+(t*r.x+b*r.y)*vB.x*.9);
  }` : ''}
  float broad=textureLod(uScan,vec3(uv*.021+.2,2.),2.).b; base*=.80+.40*broad;
  if(vB.z>.5&&vB.z<1.5&&a.y<.72){ // courses of dressed stone
    float row=floor(vPoint.y/.46); vec2 q=vec2(uv.x/.98+fract(row*.618)*.9,vPoint.y/.46); vec2 e=min(fract(q),1.-fract(q))*vec2(.98,.46);
    float w=length(dy)+length(dx); float line=1.-smoothstep(.006,.016+w,min(e.x,e.y)); float fade=1.-smoothstep(.05,.22,w);
    float tone=fract(sin(dot(vec2(floor(q.x),row),vec2(12.99,78.23)))*4375.5); base*=1.-line*.42*fade+(tone-.5)*.24*fade;
  } else if(vB.z>1.5&&vB.z<2.5&&a.y>.72&&vPoint.y<.4){ // slabs of the nave
    vec2 q=vPoint.xz/1.25; vec2 e=min(fract(q),1.-fract(q))*1.25; float w=length(dy)+length(dx);
    float line=(1.-smoothstep(.004,.010+w,min(e.x,e.y)))*(1.-smoothstep(.06,.3,w)); float tone=fract(sin(dot(floor(q),vec2(12.99,78.23)))*4375.5);
    base*=1.+(tone-.5)*.2; base*=1.-line*.5; rough+=line*.4+tone*.05;
  }
  if(uLevel>2.5&&vA.x<.5&&vLight.x>.12&&a.y<.5){ // windows of the distant city
    vec2 q=vec2(uv.x/2.6,vPoint.y/3.4); vec2 f2=abs(fract(q)-.5); float w=step(f2.x,.2)*step(f2.y,.31)*(1.-smoothstep(260.,520.,far));
    base*=1.-.62*w; 
  }
  if(vB.z>8.5){ colour=finish(vColour*mix(7.,3.2,uNight)/max(uExposure*.35,.35)); return; }
  float up=.5+.5*n.y;
  vec3 ambient=uSky*vLight.x*(.62+.38*up)+uGround*vLight.x*(1.25-up)+uEast*vLight.y+uWest*vLight.z+uLamp*vLight.w;
  ambient*=.86+.14*dot(n,g);
  if(uNight>.01){ // floodlights around the church
    vec2 q=abs(vPoint.xz-vec2(0.,-47.))-vec2(40.,54.); float w=1.-smoothstep(0.,5.,max(q.x,q.y));
    ambient+=vec3(1.,.7,.4)*uNight*w*(1.-uIndoors)*smoothstep(.02,.3,vLight.x)*(.7-.5*n.y)*(.05+.2*exp(-max(vPoint.y,0.)/38.));
  }
  float ndl=dot(n,uSun)*step(0.,dot(g,uSun)); vec3 sun=vec3(0.);
  if(ndl>0.) sun=uSunColour*sunlight(vPoint,g,grain(gl_FragCoord.xy));
  vec3 lit=base*(1.-vA.w)*(ambient+sun*max(ndl,0.));
  vec3 f0=mix(vec3(.04),vColour,vA.w);
  ${f.gloss ? `if(rough<.8){
    vec3 h=normalize(v+uSun); float nh=max(dot(n,h),0.),nv=clamp(dot(n,v),.02,1.),m=rough*rough,q=nh*nh*(m*m-1.)+1.;
    float d=m*m/(3.1416*q*q); vec3 fr=f0+(1.-f0)*pow(1.-clamp(dot(v,h),0.,1.),5.);
    lit+=sun*max(ndl,0.)*fr*min(d*.25/(nv*.5+.5),24.);
    vec3 fe=f0+(max(vec3(1.-rough),f0)-f0)*pow(1.-nv,5.); vec3 r=reflect(-v,n);
    vec3 env=mix(ambient*1.15,heaven(r)*smoothstep(-.1,.5,r.y),clamp(vLight.x*1.4-.2,0.,1.)*(1.-rough));
    ${f.mirror ? `if(vB.z>1.5&&vB.z<2.5&&vPoint.y<.4&&g.y>.8&&uIndoors>.01){ vec2 s=gl_FragCoord.xy*uScreen.zw; s+=(n.xz-g.xz)*.22+(scan.rg-.5)*.006; vec3 m0=textureLod(uMirror,s,rough*5.).rgb; env=mix(env,m0,uIndoors); fe=max(fe,vec3(.055))*1.5; }` : ''}
    lit+=env*fe*(1.-rough*.5)*(.35+.65*min(1.,dot(ambient,vec3(4.))));
  }` : `if(vA.w>.3) lit+=f0*(ambient*1.2+sun*max(ndl,0.)*.8);
  else if(vB.w>.6){ float fe=.05+.5*pow(1.-clamp(dot(n,v),0.,1.),4.); vec3 r=reflect(-v,n); lit+=fe*mix(ambient,heaven(r),clamp(vLight.x*1.4-.2,0.,1.)); }`}
  colour=finish(haze(lit,-v,far*(1.-.8*uIndoors)));
}`

export const leafVertex = head + attributes + leafQuad + `
out vec3 vUv; out vec3 vPoint; out vec3 vNormal; out vec3 vColour; out vec4 vLight;
void main(){
  vec3 c=aPosition*uNode.w+uNode.xyz; vec3 p=spread(c,uEye,vUv); vPoint=p; vNormal=octahedral(aNormal);
  vColour=vec3(aRed,aRest); vColour*=vColour; vLight=aLight*aLight*vec4(1.,.35,0.,2.); gl_Position=uView*vec4(p,1.);
}`

export const leafFragment = (f: Features) => head + `
precision highp sampler2DArray;
in vec3 vUv; in vec3 vPoint; in vec3 vNormal; in vec3 vColour; in vec4 vLight;
uniform vec3 uEye; uniform sampler2DArray uLeaves; uniform float uIndoors;
out vec4 colour;
${lights}${shadow(Math.min(f.taps, 4), f.cascade, f.compare)}${finish(f.hdr)}
void main(){
  vec4 t=texture(uLeaves,vUv); if(t.a<.42) discard;
  vec3 n=normalize(vNormal), d=vPoint-uEye; float far=length(d); vec3 v=d/far;
  vec3 base=vColour*(.55+.85*t.r*t.r*1.6);
  float wrap=clamp(dot(n,uSun)*.6+.4,0.,1.);
  vec3 sun=uSunColour*sunlight(vPoint,uSun*.25,grain(gl_FragCoord.xy));
  float through=pow(max(dot(v,uSun),0.),3.);
  vec3 lit=base*(uSky*(vLight.x*1.25+.09)*(.75+.25*n.y)+uGround*(vLight.x+.1)*1.1+uLamp*vLight.w+sun*wrap*.85)+base*vec3(1.25,1.3,.4)*sun*(.16+.75*through);
  colour=finish(haze(lit,v,far));
}`

export const glassVertex = head + attributes + `
out vec3 vPoint; out vec3 vNormal; out vec4 vLight; flat out int vKind;
void main(){ vec3 p=aPosition*uNode.w+uNode.xyz; vPoint=p; vNormal=octahedral(aNormal); vLight=aLight*aLight; vKind=int(aKind); gl_Position=uView*vec4(p,1.); }`

const pane = `
vec2 paneUv(vec3 p,vec3 n){ float u=abs(n.x)>abs(n.z)?p.z:p.x; return vec2(u/4.6,-p.y/9.2+.11*floor(u/7.5)); }`

export const glassFragment = (f: Features) => head + `
precision highp sampler2DArray;
in vec3 vPoint; in vec3 vNormal; in vec4 vLight; flat in int vKind;
uniform vec3 uEye; uniform sampler2DArray uGlass; uniform float uIndoors,uTime;
${f.mirror ? 'uniform vec4 uScreen;' : ''}
out vec4 colour;
${lights}${pane}${finish(f.hdr)}
void main(){
  vec3 d=vPoint-uEye; float far=length(d); vec3 v=d/far; vec3 n=normalize(vNormal);
  if(vKind==17){ // the pond
    vec2 w=vPoint.xz; vec2 s=vec2(sin(w.x*2.1+uTime*.9+sin(w.y*1.3))+sin(w.y*5.2-uTime*1.4)*.5,sin(w.y*2.4+uTime*.8+sin(w.x*1.7))+sin(w.x*4.6+uTime*1.2)*.5);
    n=normalize(vec3(s.x*.012,1.,s.y*.012)); vec3 r=reflect(v,n); r.y=abs(r.y); float fr=.03+.97*pow(1.-clamp(-dot(v,n),0.,1.),5.);
    vec3 c=vec3(.012,.035,.028)*(uSky+uGround)*2.; c=mix(c,heaven(r),fr)+uSunColour*pow(max(dot(r,uSun),0.),900.)*8.;
    colour=finish(haze(c,v,far)); return;
  }
  if(dot(n,v)>0.) n=-n;
  vec3 t=texture(uGlass,vec3(paneUv(vPoint,n),vKind==18?0.:1.)).rgb; t*=t;
  float eastSide=vKind==18?1.:0.;
  // Seen from inside the panes glow with the sky and the sun behind them. Outside they are dark.
  vec3 axis=abs(n.x)>.5?vec3(sign(n.x),0.,0.):vec3(0.,0.,sign(n.z)); vec2 core=vec2(0.,-52.); vec2 toCore=core-vPoint.xz;
  float inner=smoothstep(-.1,.1,dot(n.xz,normalize(toCore)))*uIndoors;
  float behind=max(dot(-n,uSun),0.);
  vec3 sky=(uSky*1.05+uGround*.8)+uSunColour*(.10+.42*behind)+uSunColour*pow(max(dot(v,uSun),0.),30.)*.5;
  vec3 glow=t*sky*1.5+t*uLamp*uNight*.05;
  vec3 r=reflect(v,n); vec3 front=heaven(vec3(r.x,abs(r.y),r.z))*(.05+.6*pow(1.-clamp(-dot(v,n),0.,1.),4.))+t*(uSky*.16+uSunColour*max(dot(n,uSun),0.)*.03)+t*uLamp*uNight*.9;
  colour=finish(haze(mix(front,glow,inner),v,far*(1.-uIndoors)));
}`

export const shadowVertex = head + attributes + leafQuad + `
uniform bool uLeaf; out vec3 vUv; out vec3 vPoint; out vec3 vNormal; flat out int vKind;
void main(){ vec3 p=aPosition*uNode.w+uNode.xyz; vUv=vec3(0.); vPoint=p; vNormal=octahedral(aNormal); vKind=int(aKind);
  if(uLeaf) p=spread(p,p+uEye*50.,vUv); gl_Position=uView*vec4(p,1.); }`
export const shadowFragment = head + `
precision mediump sampler2DArray;
uniform bool uLeaf,uPane; uniform sampler2DArray uLeaves,uGlass; in vec3 vUv; in vec3 vPoint; in vec3 vNormal; flat in int vKind; out vec4 colour;
${pane}
void main(){ colour=vec4(1.);
  if(uLeaf&&texture(uLeaves,vUv).a<.45) discard;
  if(uPane){ if(vKind==17) discard; vec3 t=texture(uGlass,vec3(paneUv(vPoint,normalize(vNormal)),vKind==18?0.:1.)).rgb; colour=vec4(t,gl_FragCoord.z); }
}`

export const screenVertex = head + `out vec2 vUv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); vUv=p*.5+.5; gl_Position=vec4(p,1.,1.); }`

export const skyFragment = (clouds: number, hdr: boolean) => head + `
in vec2 vUv; uniform mat4 uInverse; uniform vec3 uEye; uniform float uTime; out vec4 colour;
${lights}${finish(hdr)}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<${Math.max(1, clouds)};i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
void main(){
  vec4 w=uInverse*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(w.xyz/w.w-uEye); vec3 c=heaven(d);
  float s=max(dot(d,uSun),0.);
  if(uNight>.2&&d.y>0.){ vec2 q=d.xz/(d.y+.35)*90.; float h=hash(floor(q)); vec2 f=fract(q)-.5; c+=vec3(.9,.95,1.1)*uNight*.05*step(.985,h)*smoothstep(.22,.0,length(f))*smoothstep(0.,.3,d.y); }
  ${clouds ? `if(d.y>.015){
    vec2 p=d.xz/(d.y+.12)*1.05+vec2(uTime*.0035,0.); float n=fbm(p*1.25+vec2(3.1,1.7)); float m=smoothstep(.5,.83,n+.05)*smoothstep(.015,.2,d.y);
    ${clouds > 3 ? 'float n2=fbm(p*1.25+vec2(3.1,1.7)+normalize(uSun.xz+1e-4)*.16); float lit=clamp(.62+(n-n2)*2.6,0.,1.);' : 'float lit=.75;'}
    vec3 cloud=uHorizon*.62+uSunColour*(.10+.13*lit+.3*pow(s,8.)*(1.-m)); c=mix(c,cloud,m*.86);
  }` : ''}
  c+=uSunColour*(smoothstep(.99985,.99994,s)*30.*(1.-uNight)+smoothstep(.99965,.9998,s)*18.*uNight);
  colour=finish(c);
}`

// ---- after-effects of the upper tiers
export const occlusionFragment = head + `
in vec2 vUv; uniform highp sampler2D uDepth; uniform vec4 uLens; uniform vec2 uUsed; uniform vec2 uSize; out vec4 colour;
float depth(vec2 u){ float z=texture(uDepth,min(u,1.-.5/uSize)*uUsed).r*2.-1.; return uLens.w/(z+uLens.z); }
vec3 point(vec2 u){ float z=depth(u); return vec3((u*2.-1.)*uLens.xy*z,-z); }
void main(){
  vec3 p=point(vUv); if(-p.z>220.){ colour=vec4(1.,0.,0.,1.); return; }
  vec2 e=1./uSize; vec3 r=point(vUv+vec2(e.x,0.))-p,l=p-point(vUv-vec2(e.x,0.)),u=point(vUv+vec2(0.,e.y))-p,d=p-point(vUv-vec2(0.,e.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
  float turn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283; float radius=min(.5/(-p.z*uLens.y)*1.1,.16); float occ=0.;
  for(int i=0;i<12;i++){ float a=turn+float(i)*2.39996; float q=sqrt((float(i)+.5)/12.)*radius; vec2 o=vec2(cos(a)*uLens.y/uLens.x,sin(a))*q; vec3 s=point(clamp(vUv+o,.5/uSize,1.-.5/uSize))-p; float dd=dot(s,s); occ+=max(0.,dot(s,n)-.012-.0016*-p.z)/(dd+.02)*(1.-smoothstep(.3,1.3,dd)); }
  colour=vec4(clamp(1.-occ*.115,0.,1.),-p.z/220.,0.,1.);
}`
export const beamFragment = (steps: number, compare: boolean) => head + look(compare) + `
in vec2 vUv; uniform highp sampler2D uDepth; uniform mat4 uInverse; uniform vec3 uEye,uSun,uSunColour; uniform vec2 uUsed; uniform float uIndoors; out vec4 colour;
uniform highp ${map(compare)} uShadow; uniform sampler2D uTint; uniform mat4 uSunView; uniform float uTime;
void main(){
  float z=texture(uDepth,vUv*uUsed).r; vec4 w=uInverse*vec4(vec3(vUv,z)*2.-1.,1.); vec3 end=w.xyz/w.w; vec3 d=end-uEye; float far=length(d); d/=far; far=min(far,mix(120.,75.,uIndoors));
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float stepL=far/float(${steps}); vec3 sum=vec3(0.);
  for(int i=0;i<${steps};i++){ vec3 p=uEye+d*stepL*(float(i)+j); vec3 s=(uSunView*vec4(p,1.)).xyz; if(any(greaterThan(abs(s-.5),vec3(.5)))) continue; float v=look(uShadow,vec3(s.xy,s.z-.0008)); if(v<=0.) continue; vec4 t=texture(uTint,s.xy); vec3 c=s.z>t.a+.004?t.rgb*t.rgb*1.6:vec3(.35); sum+=v*c; }
  float g=.55,mu=dot(d,uSun),ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.5+.45;
  colour=vec4(sum*stepL*uSunColour*ph*mix(.00055,.0052,uIndoors),1.);
}`
export const blurFragment = head + `
in vec2 vUv; uniform sampler2D uSource; uniform vec2 uStep; out vec4 colour;
void main(){ vec4 c=texture(uSource,vUv); vec4 s=c*.2; float w=.2; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 t=texture(uSource,vUv+uStep*float(i)); float k=.16; k*=exp(-abs(t.g-c.g)*uStep.x*0.)*1.; s+=t*k; w+=k; } colour=s/w; }`
export const occlusionBlur = head + `
in vec2 vUv; uniform sampler2D uSource; uniform vec2 uStep; out vec4 colour;
void main(){ vec4 c=texture(uSource,vUv); float s=c.r,w=1.; for(int i=-3;i<=3;i++){ if(i==0) continue; vec4 t=texture(uSource,vUv+uStep*float(i)); float k=exp(-abs(t.g-c.g)*900.); s+=t.r*k; w+=k; } colour=vec4(s/w,c.g,0.,1.); }`
export const downFragment = (first: boolean) => head + `
in vec2 vUv; uniform sampler2D uSource; uniform vec2 uStep; uniform vec2 uUsed; uniform float uExposure; out vec4 colour;
void main(){ vec2 u=vUv*uUsed,m=uUsed-uStep; vec3 c=texture(uSource,min(u+uStep*vec2(-.5,-.5),m)).rgb+texture(uSource,min(u+uStep*vec2(.5,-.5),m)).rgb+texture(uSource,min(u+uStep*vec2(-.5,.5),m)).rgb+texture(uSource,min(u+uStep*vec2(.5,.5),m)).rgb; c*=.25;
  ${first ? 'c*=uExposure; float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-.85)/max(l,1e-4)/(1.+l*.06);' : ''} colour=vec4(c,1.); }`
export const upFragment = head + `
in vec2 vUv; uniform sampler2D uSource; uniform vec2 uStep; out vec4 colour;
void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) s+=texture(uSource,vUv+uStep*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.); colour=vec4(s/16.,1.); }`
export const composeFragment = head + `
in vec2 vUv; uniform sampler2D uScene,uBloom,uOcclusion,uBeams; uniform vec2 uUsed; uniform vec2 uTexelSize; uniform float uAspect; out vec4 colour;
${lights}
void main(){
  vec2 u=min(vUv*uUsed,uUsed-uTexelSize*.5); vec3 c=texture(uScene,u).rgb;
  // Sharpen lightly. The scene may be drawn at less than the full resolution.
  vec3 n=texture(uScene,min(u+vec2(uTexelSize.x,0.),uUsed-uTexelSize)).rgb+texture(uScene,u-vec2(uTexelSize.x,0.)).rgb+texture(uScene,min(u+vec2(0.,uTexelSize.y),uUsed-uTexelSize)).rgb+texture(uScene,u-vec2(0.,uTexelSize.y)).rgb;
  vec3 k=c+(c*4.-n)*.09; c=clamp(k,min(c,n*.25)*.8,max(c,n*.25)*1.2);
  float ao=texture(uOcclusion,vUv).r; float l=dot(c,vec3(.3))*uExposure; c*=mix(ao,1.,smoothstep(.6,3.,l)*.7);
  c+=texture(uBeams,vUv).rgb; c+=texture(uBloom,vUv).rgb*.055/uExposure;
  vec2 q=(vUv-.5)*vec2(min(uAspect,1.4),1.); c*=1.-.32*dot(q,q);
  colour=vec4(film(c)+(grain(gl_FragCoord.xy)-.5)/255.,1.);
}`
export const copyFragment = head + `in vec2 vUv; uniform sampler2D uSource; out vec4 colour; void main(){ colour=vec4(min(texture(uSource,vUv).rgb,vec3(40.)),1.); }`

export const probeFragment = head + 'uniform highp sampler2DShadow uShadow; out vec4 colour; void main(){ colour=vec4(texture(uShadow,vec3(.5))); }'
