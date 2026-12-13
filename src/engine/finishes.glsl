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
    wear*=mix(vec3(1.),vec3(.958,.737,.561),rust);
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
