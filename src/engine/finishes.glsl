float field2(vec2 p);
// Hand-split sandstone in level courses. x: relief in metres, y: tone of the
// block, z: second random value, w: mortar and shadow between the courses.
vec4 courses(vec2 p,float h){
    p.y+=.035*field2(vec2(p.x*.7,floor(p.y/h)*3.7));
    float row=floor(p.y/h);
    float r=fract(sin(row*12.9898)*43758.5453);
    float w=h<.3?41.:h*(1.7+1.9*r);
    float col=floor(p.x/w+r*7.3);
    vec2 q=vec2(fract(p.x/w+r*7.3),fract(p.y/h));
    vec2 id=fract(vec2(sin(col*127.1+row*311.7),sin(col*269.5+row*183.3))*43758.5453);
    vec2 edge=min(q,1.-q)*vec2(w,h);
    float joint=1.-smoothstep(.004,.03,min(edge.x*1.5,edge.y));
    // Long slabs without upright joints: the bed itself opens and closes.
    if(h<.3)joint*=.35+.65*smoothstep(.3,.7,field2(vec2(p.x*.8,row*3.1)));
    // Split faces break in long horizontal scallops and belly out in the middle.
    float split=field2(vec2(p.x*.93+row*5.,p.y*7.+3.*field2(p*vec2(1.7,2.3))));
    float chip=field2(vec2(p.x*7.,p.y*15.)+id*9.)*.6+field2(p*vec2(23.,41.))*.4;
    float belly=sin(3.14159*q.y);
    float relief=.024*pow(belly,.25)+.074*split+.022*chip+(h<.3?.03:.042)*id.y;
    return vec4(relief*(1.-joint),id,joint);
}
// The scans are far more orange than Montjuïc sandstone. Keep their grain and
// bring the hue back to the beige, grey and rose of the real walls.
vec3 montjuic(vec3 color,float amount){
    float l=dot(color,vec3(.31,.55,.14));
    float vary=field2(vec2(point.x+point.z*.83,point.y*1.7)*.37);
    return mix(color,l*mix(vec3(1.27,.972,.665),vec3(1.16,.988,.79),vary),amount);
}
// Honed column cladding: mineral grain, drum joints, and for the sandstone
// the drifting beds of the quarry. The base colour names the stone.
vec3 honed(vec2 st){
    float px=max(length(dFdx(st)),length(dFdy(st)));
    float sand=smoothstep(.28,.5,1.-base.b/max(base.r,.001));
    float drum=floor(st.y/1.17+.5);
    float tone=fract(sin(dot(vec3(drum,pivot.xz),vec3(12.989,7.233,3.719)))*4375.85);
    float cloud=field2(st*vec2(.9,.5)+tone*9.);
    float beds=field2(vec2(st.x*.55+tone*17.,st.y*3.4+1.7*cloud+tone*5.));
    vec2 q=mat2(.83,.56,-.56,.83)*st;
    float grain=mix(field2(q*61.)*.6+field2(q*147.)*.4,.5,smoothstep(.003,.014,px));
    vec3 c=base*(.93+.12*tone)*(.93+.14*cloud);
    c*=mix(1.+.62*(grain-.5),1.+.18*(grain-.5),sand);
    c*=mix(vec3(1.),mix(vec3(1.05,.93,.83),vec3(.97,1.02,1.03),beds),sand);
#if DETAIL >= 1
    // Mineral inclusions follow the bedding of each individual drum.
    float vein=field2(q*vec2(2.7,13.)+vec2(cloud,tone)*5.);
    float fine=1.-smoothstep(.007,.043,px);
    c*=1.+fine*mix(.27,.13,sand)*(smoothstep(.48,.79,vein)-.31);
#if DETAIL >= 2
    float crystal=field2(q*184.+tone*29.);
    c+=base*vec3(.21,.19,.16)*smoothstep(.73,.94,crystal)*(1.-smoothstep(.001,.005,px));
#endif
#endif
    float seam=abs(fract(st.y/1.17)-.5);
    seam=(.5-seam)*1.17;
    return c*(1.-.2*(1.-smoothstep(.002,.0035+px,seam))*min(1.,.012/px));
}
// Broken gold and green glass set around each skylight, running down the
// folds of the vault in rays. t is 0 at the rim and 1 at the opening.
void goldenVault(float t,inout vec3 color,inout float r){
    vec2 d=point.xz-pivot.xz;
    float a=atan(d.y,d.x),reach=length(d);
    float fold=.5-.5*cos(a*16.);
    float ray=smoothstep(.0,.07,fold-1.08*(1.-smoothstep(.02,.66,t)));
    if(ray<=0.)return;
    vec2 q=vec2(a*reach,t*4.1)*8.;
    q+=.33*vec2(field2(q*1.7),field2(q*1.7+9.));
    q.x+=.5*mod(floor(q.y),2.);
    vec2 cell=floor(q),e=.5-abs(fract(q)-.5);
    float px=length(fwidth(q));
    float id=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5);
    float gap=(1.-smoothstep(.03,.07+px,min(e.x,e.y)))*min(1.,.4/max(px,.001));
    vec3 gold=mix(vec3(.66,.4,.09),vec3(.82,.6,.2),id);
    vec3 green=mix(vec3(.24,.33,.1),vec3(.55,.53,.17),id);
    vec3 glass=mix(gold,green,step(.93-.27*(1.-smoothstep(.36,.62,t)),fract(id*7.3)));
    glass=mix(glass,vec3(.68,.47,.13),smoothstep(.5,1.6,px));
    color=mix(color,mix(glass,color*.6,gap*.7),ray);
    r=mix(r,.3,ray*(1.-gap));
}
// Broken, dripping stone below the resolution of the modelled relief.
float brokenStone(vec2 p){
    vec2 q=p+vec2(.21*field2(p*vec2(1.7,.9)),0.);
    float a=1.-abs(2.*field2(q*vec2(4.3,1.5))-1.);
    // Turn every octave, or the noise lattice shows as a weave.
    float b=1.-abs(2.*field2(mat2(.89,.31,-.45,.95)*q*vec2(10.7,5.3)+7.)-1.);
    float c=field2(mat2(.79,.61,-.61,.79)*q*vec2(27.,19.));
    float d=field2(mat2(.52,-.85,.85,.52)*q*63.);
    // Weathered knobs and pits. Sharp ridges at this size would look like fur.
    return .05*a*a+.011*b+.03*c*c+.011*d*d;
}
float brokenStone(vec3 p,bool side,bool top){
    return brokenStone(top?p.xz:side?vec2(p.x+p.z*.27,p.y):p.zy);
}
void encrusted(vec2 st,vec3 n,float amount,inout vec3 color,inout vec3 N){
    float px=max(length(dFdx(point)),length(dFdy(point)));
    float near=amount*(1.-smoothstep(.02,.16,px));
    if(near<.01)return;
    float e=max(.006,px*.7);
    vec3 up=normalize(vec3(0.,1.,0.)-n*n.y+vec3(1.e-4)),side=cross(up,n);
    // One drawing per side of the stone. The seam wanders like a chipped edge.
    float chip=.2*(field2(point.zy*3.7+point.x)-.5);
    bool turn=abs(n.z)>.68+chip,top=abs(n.y)>.66+chip;
    float h=brokenStone(point,turn,top);
    vec2 g=vec2(brokenStone(point+side*e,turn,top),brokenStone(point+up*e,turn,top))-h;
    vec2 s=clamp(g/e*1.15,-1.4,1.4)*near;
    N=normalize(N-side*s.x-up*s.y);
    color*=mix(1.,.76+smoothstep(.012,.075,h)*.34,near);
    // Shells and sand of the Montjuïc stone, visible in the shade as well.
    float close=1.-smoothstep(.003,.014,px);
    if(close>0.){
        vec2 q=turn?vec2(point.x+point.z*.27,point.y):point.zy;
        float sand=field2(q*83.),pit=smoothstep(.62,.78,field2(q*31.+5.));
        color*=mix(1.,(.82+.36*sand)*(1.-.38*pit),close);
    }
}
void quarried(vec2 st,vec3 n,float h,float depth,inout vec3 color,inout vec3 N){
    float px=max(length(fwidth(st)),.0004);
    float near=1.-smoothstep(.10,.62,px/h);
    vec4 c=courses(st,h);
    vec2 broad=st*vec2(.21,.33);
    float cloud=field2(broad)*.6+field2(broad*3.1)*.4;
    // Ochre, grey-brown, rose and a few almost black iron-bearing stones.
    float t=mix(.5,c.y,near);
    vec3 stone=mix(vec3(.365,.268,.186),vec3(.505,.398,.288),t);
    stone=mix(stone,vec3(.43,.287,.213),near*smoothstep(.62,.9,c.z)*.75);
    stone=mix(stone,vec3(.345,.304,.25),smoothstep(.45,.75,cloud)*.55);
    stone*=1.-.42*near*smoothstep(.9,.96,c.y);
    float cavity=mix(.62,smoothstep(-.01,.115,c.x),near);
    stone*=.7+.38*cavity;
    stone*=1.-.3*c.w*near;
    // Rain leaves dark runs below the ledges.
    float run=field2(vec2(st.x*2.3,st.y*.11))*.6+field2(vec2(st.x*6.1,st.y*.23))*.4;
    stone*=1.-.3*smoothstep(.52,.8,run);
    color*=stone;
    if(near>.01){
        float e=max(.011,px*.75);
        float x=courses(st+vec2(e,0.),h).x-c.x,y=courses(st+vec2(0.,e),h).x-c.x;
        vec3 up=normalize(vec3(0.,1.,0.)-n*n.y+vec3(1.e-4)),side=cross(up,n);
        vec2 slope=clamp(vec2(x,y)/e*depth,-1.5,1.5)*near;
        N=normalize(n-side*slope.x-up*slope.y);
    }
}
vec3 plaza(vec2 plan){
    vec3 diffuseColor=vec3(1.);
    vec2 vMapUv=plan*.46;
    vec2 uv=plan/vec2(.57,1.14);
     vec2 footprint=max(fwidth(uv),vec2(.0001));
     uv.y+=.5*mod(floor(uv.x),2.);
     vec2 id=floor(uv);
     vec3 cell=fract(vec3(id.xyx)*vec3(.1031,.1030,.0973));
     cell+=dot(cell,cell.yzx+33.33);
     cell=fract((cell.xxy+cell.yzz)*cell.zyx);
     vec3 stone=textureGrad(surface,vMapUv+cell.xy,dFdx(vMapUv),dFdy(vMapUv)).rgb;
     vec2 dist=.5-abs(fract(uv)-.5);
     vec2 seam=(1.-smoothstep(vec2(0.),vec2(.008,.004)+footprint,dist))*min(vec2(1.),vec2(.013,.007)/footprint);
     float lip=smoothstep(.497,.5,max(abs(fract(uv).x-.5),abs(fract(uv).y-.5)))*min(1.,.05/footprint.x);
     vec3 tint=mix(vec3(.88,.831,.776),vec3(1.11,1.073,1.036),cell.z);
     float mottling=texture(roughnessMap,plan*.114).r;
     float d=abs(plan.y+60.);
     float strip=1.-smoothstep(.002,.009,abs(d-2.39)-.103);
     float wear=.77+.26*mottling+.05*cos(d*1.57);
     float footing=length(vec2(plan.x-35.,abs(mod(d-2.38,2.84)-1.42)));
     if(d<16.)wear*=.45+.55*smoothstep(.55,1.257,footing);
     diffuseColor.rgb*=stone*tint*(1.-.816*max(seam.x,seam.y)+lip*.183)*wear*mix(vec3(1.),vec3(.407,.395,.388),strip);

    return diffuseColor;
}
vec3 courtyard(vec3 facade,vec3 orient){
    vec2 lot=fract(pivot.xz*vec2(.8127,.3701));
    float horizontal=orient.x>.7?facade.z:facade.x;
    vec2 cell=vec2(horizontal+lot.x*2.,facade.y-2.)/vec2(2.917+.612*lot.x,2.975+.27*lot.y);
    vec2 pos=fract(cell+.5)-.5;
    vec2 gap=abs(pos);
    float aa=max(.012,length(fwidth(cell))*.43);
    vec2 id=floor(cell+.5);
    float seed=fract(41.13*fract(dot(id,vec2(.3127,.7973))+lot.x));
    float edge=max(gap.x-.214,gap.y-.319);
    float opening=1.-smoothstep(-aa,aa,edge);
    float arch=1.-smoothstep(.024-aa,.04+aa,edge);
    float divider=smoothstep(.006,.011+aa,gap.x)*smoothstep(.01,.025+aa,abs(pos.y-.13));
    float shutter=step(.652,seed)*smoothstep(.97-seed-aa,.97-seed+aa,pos.y);
    vec3 pane=vec3(.614,.878,1.21)*(.137+.312*seed)*(.979-.571*pos.y);
    vec3 shade=mix(mix(vec3(.62,.581,.476),pane,divider),vec3(.492,.427,.362),shutter);
    float soffit=1.-.24*smoothstep(.296,.361+aa,pos.y);
    vec3 wall=mix(vec3(soffit),vec3(1.286,1.255,1.169),arch);
    return mix(mix(wall,shade,opening),vec3(1.),orient.y);
}
vec3 inlay(vec3 point){
    vec3 lit=vec3(1.);
    float L=abs(point.x);
           float row=abs(mod(-point.z-7.2,1.6)-.8);
           float side=min(abs(L-5.1),abs(L-10.55));
           float foot=length(vec2(abs(side-2.),max(0.,row-.25)));
           if(point.z<((point.x<0.&&L<7.5)?-13.55:-7.4)&&point.z>-42.4){
             lit*=1.-.64*(1.-smoothstep(.02,.34,foot));
             lit*=1.-.46*(1.-smoothstep(1.9,2.7,side))*(1.-smoothstep(.04,.8,row));
           }
           float pier=length(vec2(min(abs(L-7.5),abs(L-15.)),mod(point.z+3.75,7.5)-3.75));
           if(abs(point.z+60.)>3.75)lit*=.36+.64*smoothstep(.93,2.05,pier);
           vec2 dist=abs(fract(point.xz/1.5+.5)-.5);
           vec2 width=max(fwidth(point.xz/1.5),vec2(.0002));
           vec2 grout=(1.-smoothstep(vec2(0.),.004+width,dist))*min(vec2(1.),.008/width);
           lit*=1.-.68*max(grout.x,grout.y);
    return lit;
}
vec3 detailNormal(vec3 n,vec2 st,float amount){
    vec3 a=dFdx(point),b=dFdy(point);
    vec2 da=dFdx(st),db=dFdy(st);
    vec3 u=cross(b,n),v=cross(n,a);
    vec3 t=u*da.x+v*db.x,s=u*da.y+v*db.y;
    float norm=inversesqrt(max(max(dot(t,t),dot(s,s)),1.e-14));
    vec3 q=texture(relief,st).xyz*2.-1.;
    return normalize(n*max(q.z,.44)+amount*norm*(t*q.x+s*q.y));
}
// Blend in object space before computing the final normal. A planar chart
// on a face would stretch over the temples and break at the jaw.
vec3 carvedGrain(vec3 p,vec3 w){
    return texture(surface,p.zy).rgb*w.x+
           texture(surface,p.xz).rgb*w.y+
           texture(surface,p.xy).rgb*w.z;
}
vec3 cutNormal(vec3 n,vec3 p,float depth){
    vec3 w=pow(abs(n),vec3(4.));
    w/=dot(w,vec3(1.));
    vec2 a=texture(relief,p.zy).xy*2.-1.;
    vec2 b=texture(relief,p.xz).xy*2.-1.;
    vec2 c=texture(relief,p.xy).xy*2.-1.;
    vec3 slope=w.x*vec3(0.,a.yx)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c,0.);
    return normalize(n+depth*(slope-n*dot(slope,n)));
}
vec3 marble(vec2 vMapUv){
    float bed=(point.y-.79)/1.52;
       vec2 offset=fract(floor(bed)*vec2(.618,.381));
       vec2 gradX=dFdx(vMapUv), gradY=dFdy(vMapUv);
       vec3 grain=textureGrad(surface,vMapUv+offset,gradX,gradY).rgb;
       vec3 flecks=texture(surface,mat2(2.7,1.4,-1.4,2.7)*vMapUv+point.xz*.09).rgb;
       float width=max(.001,fwidth(bed));
       float joint=1.-smoothstep(.001,.004+width*.55,abs(fract(bed+.5)-.5));

    return (.43*grain+.32*flecks+vec3(.154,.147,.139))*(1.-.53*joint*min(1.,.012/width));
}

// Continuous stone wear in metres. Slow changes in the grain steer much finer runnels.
float field2(vec2 p) {
    vec2 id=floor(p),w=fract(p);
    vec4 h=vec4(0.,.1031,.0973,.2004)+dot(id,vec2(.1031,.0973));
    h=fract(h);
    h*=h+31.71;
    h=fract(h*(h+3.17));
    w=w*w*(3.-2.*w);
    return mix(mix(h.x,h.y,w.x),mix(h.z,h.w,w.x),w.y);
}
// Dark red ground, paler clouds, small feldspar crystals and a few healed cracks.
vec3 porphyry(vec3 n){
    vec2 p=abs(n.y)>.6?point.xz:abs(n.x)>.6?point.zy+3.:point.xy;
    float cloud=field2(p*2.3)*.6+field2(p*7.1+4.)*.4;
    vec2 seam=p*1.35+.55*field2(p*3.4);
    float healed=pow(1.-abs(2.*field2(seam)-1.),18.);
    float px=length(fwidth(p));
    float near=1.-smoothstep(.002,.009,px);
    float crystal=smoothstep(.7,.86,field2(p*118.))*near+.16*(1.-near);
    float dark=smoothstep(.72,.9,field2(p*61.+9.))*near;
    vec3 ground=mix(vec3(.21,.15,.142),vec3(.38,.285,.265),cloud);
    return ground*(1.-.35*dark)+vec3(.23,.2,.185)*crystal+vec3(.2,.17,.155)*healed;
}
void weather(vec3 n,float amount,inout vec3 color,inout vec3 N,inout float roughness) {
    vec2 wall=vec2(point.z+.738*point.x,point.y-.081*point.z+.074*point.x);
    vec2 bed=wall+vec2(.091*point.y,.233*point.z-.39*point.x);
    float warp=field2(bed*1.74);
    float vein=field2(bed*5.07+warp*1.76);
    float cell=field2(bed*19.41+1.24*vein);
    float scale=max(length(dFdx(bed)),length(dFdy(bed)));
    // Rotate and warp the pore field separately from the coarse bedding.
      vec2 pores=mat2(.815,.58,-.58,.815)*bed*137.+vec2(vein*4.,cell*1.21);
      float pits=mix(field2(pores)*.72+field2(pores*1.87-cell)*.28,.5,smoothstep(.001,.006,scale));
    float fleck=.57*cell+.43*pits;
    vec2 fall=vec2(wall.x+.027*warp+.011*vein,point.y);
    float run=field2(fall*vec2(12.5,.677))*.63+field2(fall*vec2(36.3,2.178))*.37;
    float recess=1.-smoothstep(.409,1.02,albedo.r);
    float trail=smoothstep(.544,.832,run+.16*(vein-.41))*(1.-abs(n.y));
    float damp=(1.-smoothstep(.038,.463+.51*warp,point.y))+.27*recess;
    float salt=smoothstep(.54,.733,.24*warp+.34*vein+.42*fleck);
    float rust=smoothstep(.579,.776,.52*warp+.28*cell+.2*run);
    float pore=1.-smoothstep(.149,.271,pits+.34*(cell-.5));
    vec3 wear=mix(vec3(.973,.949,.937),vec3(.49,.45,.434),trail*(.66+.5*recess));
    wear*=mix(vec3(1.),vec3(.93,.83,.735),rust);
    wear*=mix(vec3(1.),vec3(.412,.469,.329),clamp(damp*(1.37-fleck),0.,1.));
    wear*=1.01+.213*salt-.44*pore+.21*(vein-.5)+.162*(fleck-.5);
    color*=mix(vec3(1.),wear,amount);
    roughness=clamp(roughness+amount*(.089*salt-.14*damp),.18,1.);
    float height=.0021*cell+.0014*pits-.0017*pore+.0028*salt;
    vec3 dx=dFdx(point),dy=dFdy(point),a=cross(dy,n),b=cross(n,dx);
    float det=dot(dx,a);
    vec3 grad=sign(det)*(a*dFdx(height)+b*dFdy(height))/max(1.e-10,abs(det));
    N=normalize(N-amount*grad/(1.+length(grad)));
}
