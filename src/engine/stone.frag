in vec3 point,N0,albedo;
in vec2 uv;
flat in vec3 pivot;
// The fourth channel holds the share of direct sunlight. Contact shadows act on
// that share only, ambient shading on the rest. Negative: shines by itself.
layout(location=0) out vec4 outColor;
// Where the object itself has moved since the last frame, in picture widths.
layout(location=1) out vec2 motion;
in vec2 drift;
uniform sampler2D surface,relief,roughnessMap,environment,mirror,portraits;
uniform highp sampler2DShadow entranceDepth,districtDepth,nicheDepth,skylineDepth,roofDepth;
uniform mat4 entranceVP,districtVP,nicheVP,skylineVP,roofVP;
uniform vec2 viewport;
uniform bool reflected,planar;
uniform bool localShadow,streetLevel;
uniform float strength,scale,metal,rough,cut;
uniform vec3 base,emission;
uniform int finish;
uniform float clock;
// Diffuse light and blurred reflections of the painted sky, see skylight.ts.
uniform vec3 sh[9];
vec3 skyDiffuse(vec3 n){
    return 1.3*max(vec3(0.),sh[0]*.282095+.488603*(sh[1]*n.y+sh[2]*n.z+sh[3]*n.x)+
        1.092548*(sh[4]*n.x*n.y+sh[5]*n.y*n.z+sh[7]*n.x*n.z)+
        sh[6]*.315392*(3.*n.z*n.z-1.)+sh[8]*.546274*(n.x*n.x-n.y*n.y));
}
vec3 reflection(vec3 d,float r){
    vec2 uv=vec2(atan(d.z,d.x)*.159155+.5,asin(clamp(d.y,-1.,1.))*.31831+.5);
    return textureLod(environment,uv,5.*r).rgb;
}
#include finishes

uniform highp sampler3D probes;
uniform vec3 sizeField,stepField,originField;
uniform float peakField;
vec3 axisLight(vec3 uvw,float id){
    vec3 radiance=texture(probes,vec3(uvw.xy,(id+uvw.z)/6.)).rgb;
    return radiance*radiance*peakField;
}
vec3 ambientCube(vec3 n,vec3 fallback,float room){
    vec3 grid=(point+n*.41-originField)/stepField+.5;
    vec3 edge=min(grid,sizeField-grid);
    float strength=smoothstep(.0,2.,min(edge.x,min(edge.z,edge.y+2.)));
    // The probes describe the rooms and the porches. Open walls see the sky.
    strength*=max(room,1.-smoothstep(14.,24.,point.y));
    if(strength<=0.)return fallback;
    vec3 q=clamp(grid,.5*vec3(1.),sizeField-.5)/sizeField;
    vec3 field=axisLight(q,n.x>0.?0.:1.)*n.x*n.x+
               axisLight(q,n.y>0.?2.:3.)*n.y*n.y+
               axisLight(q,n.z>0.?4.:5.)*n.z*n.z;
    field=mix(field,vec3(dot(field,vec3(.28,.54,.18))),.25*room);
    vec3 bounce=field*mix(.487,.392,room)+fallback*mix(.22,.323,room);
    return mix(fallback,bounce,strength);
}
const float pi=3.14159265;
vec3 windowGlass(vec3 ray){
    vec3 glow=base*texture(surface,uv+paneOffset(pivot.xz)).rgb;
    float outside=max(max(smoothstep(27.,36.,abs(eye.x)),smoothstep(-1.,6.,eye.z)),
                      max(smoothstep(88.,94.,-eye.z),smoothstep(43.,51.,eye.y)));
    // An exterior close-up is already outside at the nave wall, well
    // before reaching the outer face of the transept.
    if(abs(abs(point.x)-22.5)<.01 && point.z<0. && point.z> -45.)
        outside=smoothstep(22.42,22.75,sign(point.x)*eye.x);
    if(abs(point.x)>27.&&abs(point.z+60.)<15.) outside=smoothstep(27.,33.,sign(point.x)*eye.x);
    if(point.z> -2. && abs(point.x)<15.)outside=smoothstep(-1.,5.,eye.z);
    vec3 across=normalize(cross(toSun,vec3(0.,1.,0.)));
    vec2 delta=vec2(dot(ray,across),dot(ray,cross(toSun,across)));
    float angle=atan(delta.y,delta.x);
    float r=length(delta);
    float h=pow(max(dot(ray,toSun),0.),48.);
    float flare=exp(-r*17.)*(1.4+7.*pow(abs(cos(angle*5.)),170.))+105.*exp(-r*152.);
    vec3 lit=glow*.68+h*vec3(1.54,.74,.23)+step(.75,dot(ray,toSun))*flare*vec3(1.,.81,.38);
    if(outside<=0.)return lit;
    // Individual panes subtly distort the environment. Black lead cames
    // keep a diffuse highlight without picking up the reflection.
    vec3 n=normalize(N0);
    vec2 tile=vec2(point.x*.723+point.z,point.y);
    vec2 cell=floor(tile*vec2(2.71,3.43));
    float wobble=field2(cell*.42+tile*1.38)-.5;
    vec2 tilt=vec2(wobble,field2(tile*1.177)-.5);
    vec3 R=reflect(ray,normalize(n+.029*vec3(tilt.yx,tilt.x)));
    // A broad reflection lobe and soft highlight shoulder keep the
    // high-contrast sky from flashing as the eye moves along the aisle.
    vec3 radiance=reflection(R,.4);
    vec3 picture=radiance/(1.+.844*dot(radiance,vec3(.213,.715,.072)));
    float reflectance=.114+.413*pow(1.-clamp(abs(dot(ray,n)),0.,1.),3.);
    float pane=smoothstep(.054,.412,dot(glow,vec3(.24,.676,.084)));
    vec3 outer=glow*.041+vec3(.021,.026,.031)+pane*reflectance*picture*vec3(.76,.88,1.);
    return mix(lit,outer,outside);
}
vec3 fresnel(vec3 F,float cosTheta){
    return F+(1.-F)*pow(1.-clamp(cosTheta,0.,1.),5.);
}
// How much of an evenly lit surrounding a surface returns. x scales the
// reflectance at right angles, y is added (after Karis).
vec2 splitSum(float r,float nv){
    vec4 k=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
    float a=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y;
    return vec2(-1.04,1.04)*a+k.zw;
}
vec3 brdf(vec3 n,vec3 V,vec3 f0,float r){
    vec3 H=normalize(V+toSun);
    float nh=max(dot(n,H),0.),nv=max(dot(n,V),.005),nl=max(dot(n,toSun),0.);
    float a=r*r,a2=a*a;
    float den=nh*nh*(a2-1.)+1.;
    float D=a2/(pi*den*den);
    float G=.5/max(.003,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
    return fresnel(f0,dot(H,V))*D*G;
}
// Relief for painted walls that have no scan: trowelled plaster, a few
// millimetres deep. It fades out before it gets finer than a pixel.
vec3 trowelled(vec3 n,inout float r){
    vec2 q=abs(n.y)>.7?point.xz:vec2(point.x*.707+point.z*.707*(n.x*n.z<0.?1.:-1.),point.y);
    float px=max(length(dFdx(q)),length(dFdy(q)));
    float near=1.-smoothstep(.012,.07,px);
    if(near<=0.)return n;
    const float e=.011;
    float h=field2(q*9.)+.45*field2(q*31.);
    vec2 slope=vec2(field2((q+vec2(e,0.))*9.)+.45*field2((q+vec2(e,0.))*31.)-h,
                    field2((q+vec2(0.,e))*9.)+.45*field2((q+vec2(0.,e))*31.)-h);
    vec3 along=normalize(cross(vec3(0.,1.,.001),n)),up=cross(n,along);
    r=clamp(r*(.86+.2*h),.2,1.);
    return normalize(n-near*.42*(along*slope.x+up*slope.y));
}
void main(){
    motion=drift;
    if(streetLevel && uv.y < -767. && distance(point.xz,eye.xz)<(uv.y < -769. ? 105. : 239.))discard;
    if(reflected&&point.y<.024)discard;
    vec3 V=normalize(eye-point);
    if(finish==SUBLEVEL){
        vec3 face=normalize(N0);
        outColor=vec4(belowSurface(dot(face,V)<0.?-face:face,V),0.);
        return;
    }
    if(point.z<0. && point.y<.24 && lowerHole(point))discard;
    if(finish==GLASS){outColor=vec4(windowGlass(-V),-1.);return;}
    if(finish==LAMP){outColor=vec4(base,-1.);return;}
    // Opposite normals can cancel out inside a coarse triangle.
    vec3 n=N0/max(length(N0),.00001);
    if(dot(n,V)<0.)n=-n;
    if(finish==CABIN){
        vec3 p=point-pivot;
        vec2 st=abs(n.y)>.5?p.xz:vec2(abs(n.z)>.5?p.x:p.z,p.y);
        float wedge=length((p+vec3(.0,-2.52,.0))*vec3(1.,.5,1.));
        vec3 bounce=vec3(1.,.877,.731)*(.298+.871/(.61+wedge*wedge));
        float light=max(dot(n,normalize(vec3(.0,2.52,.0)-p)),.0);
        vec3 surface=albedo*(bounce+.36*light);
        if(uv.x>1.5)surface=albedo*2.618;
        else if(uv.x>.5){
            float grain=field2(st*vec2(51.,3.7));
            surface*=.814+.298*grain;
        }else{
            float gleam=pow(abs(sin(4.72*reflect(-V,n).x+.216)),9.);
            float brush=field2(st*vec2(9.1,241.));
            surface=surface*(.903+.247*brush)+vec3(.147,.128,.09)*gleam;
        }
        outColor=vec4(surface,0.);
        return;
    }
    if(finish==SKYLINE){outColor=vec4(coastline(n,V),0.);return;}
    vec3 axis=abs(n);
    vec2 variation=fract(pivot.xz*vec2(.137,.253));
    vec2 st=planar?(axis.y>.695?point.xz:axis.x>axis.z?point.zy:point.xy):uv;
    st=st/(scale*(.94+.13*variation.x))+variation;
    if(finish==PLAZA)st=point.xz*1.46;
    if(finish==BARK||finish==PALMBARK){
        st=vec2(point.x*.863+point.z*.477,point.y+.063*point.z)/scale;
    }
    if(cut>0.)st=uv;
    vec4 texel=texture(surface,st);
    if(texel.a<cut)discard;
    vec3 pigment=texel.rgb;
    if(finish==SHOPS)pigment=vec3(1.);
    // A reflection is sampled through a broad roughness lobe. Resolve
    // the silhouettes, stained light and shadow, skipping subpixel relief.
    if(reflected){
        float sky=.28+.21*n.y;
        float sun=max(dot(n,toSun),0.)*visibility(skylight,sunMatrix,point+n*.033,.000047);
        vec3 light=vec3(sky)+vec3(2.11,1.69,1.15)*sun;
        float room=interior(point);
        if(room>0.)light=mix(light,vec3(.164,.137,.12)+projection(point)*4.*
          visibility(daylight,roomMatrix,point+n*.022,.000064),room);
        outColor=vec4(min(max(base*albedo*pigment*light+emission,vec3(0.)),vec3(200.)),1.);
        return;
    }
    if(finish==PLAZA)pigment=plaza(point.xz);
    if(finish==STUCCO)pigment=courtyard(point,axis);
    if(finish==MINERAL)pigment=marble(st);
    if(finish==BARK||finish==PALMBARK){
        vec2 sx=vec2(point.z,point.y)/scale,sz=point.xy/scale;
        float weight=smoothstep(.25,.93,abs(n.x));
        vec3 wood=mix(texture(surface,sz).rgb,texture(surface,sx).rgb,weight);
        float flake=field2(st*3.6+field2(st*9.2)*.417);
        float cork=wood.g+.095*(flake-.48);
        vec3 peel=mix(vec3(.672,.621,.471),vec3(1.425,1.544,1.339),smoothstep(.105,.149,cork));
        pigment=wood*(finish==BARK?peel:vec3(.944,.883,.764));
        pigment*=mix(vec3(.441,.531,.384),vec3(1.),smoothstep(.021,.871+.631*flake,point.y));
    }
    if(finish==DRESSED||finish==HONEYSTONE||finish==CHALKSTONE||finish==CRAG){
        vec3 f=pow(abs(n),vec3(5.));
        f/=dot(f,vec3(1.));
        vec3 p=point/scale;
        vec3 stone=texture(surface,p.zy).rgb*f.x+texture(surface,p.xz).rgb*f.y+texture(surface,p.xy).rgb*f.z;
        vec2 bedding=vec2(point.z+.684*point.x,point.y+.071*point.x);
        float vein=field2(bedding*vec2(1.07,1.31)+1.3*field2(bedding*.765));
        float joint=field2(mat2(.81,.59,-.59,.81)*bedding*3.71+vein*.733);
        // The scans are laminated. Keep their colour, not their stripes.
        vec3 mean=textureLod(surface,p.xy*.1,9.).rgb;
        stone=mix(mean,stone,.42);
        float patina=smoothstep(.37,.78,vein*.627+joint*.373);
        pigment=stone*mix(vec3(.88,.82,.78),vec3(1.09,1.12,1.11),patina);
        float pore=texture(roughnessMap,bedding*2.147).r;
        pigment*=.877+.194*pore;
        if(finish==HONEYSTONE) pigment=mix(pigment,vec3(dot(pigment,vec3(.24,.61,.15))),.59);
        if(finish==CHALKSTONE) pigment=mix(pigment,vec3(dot(pigment,vec3(.24,.61,.15))),.42);
    }
    if(finish==COPPER||finish==GILT){
        vec2 p=vec2(point.x+.873*point.z,point.y);
        float grain=texture(roughnessMap,p*.883).r;
        float oxide=smoothstep(.43,.771,field2(p*.714)*.47+field2(p*4.133)*.23+.35*grain);
        vec3 worn=finish==COPPER?vec3(.296,.217,.152):vec3(.676,.585,.449);
        vec3 aged=finish==COPPER?vec3(.073,.227,.207):vec3(.387,.285,.191);
        pigment=mix(worn,aged,oxide)*(.701+.496*grain+texel.r*.29);
    }
    if(finish==CERAMIC){
        vec2 p=vec2(point.y+point.x*.31,point.z+point.x*.87);
        float glaze=.791+.215*field2(p*11.);
        // Mortar in the small glazed ornaments. Larger mitres already have
        // individual tesserae and need only hairlines between their faces.
        vec2 t=p*17.;
        vec2 seam=fract(t+vec2(.517*floor(t.y),0.));
        float edge=min(min(seam.x,1.-seam.x),min(seam.y,1.-seam.y));
        float mortar=(1.-smoothstep(.012,.049,edge))*(1.-smoothstep(.11,.62,length(fwidth(t))));
        pigment*=glaze*mix(1.,.486,mortar);
    }
    if(finish==FAMILIA){
        // The niche opens east. Chart normals are in the sculptor's
        // right/up/forward frame. Reject occluded and grazing projections.
        vec4 atlas=texture(portraits,uv);
        vec2 xy=(atlas.rg*255.-128.)/127.;
        vec3 high=normalize(vec3(sqrt(max(0.,1.-dot(xy,xy))),xy.y,-xy.x));
        float gap=abs((atlas.b*2.125-.6)-(point.x-pivot.x));
        float weight=step(.0001,uv.x)*(1.-smoothstep(.006,.021,gap))*
            smoothstep(.39,.86,dot(n,high))*smoothstep(.08,.43,n.x);
        n=normalize(mix(n,high,weight));
        vec3 p=point-pivot;
        vec3 a=pow(abs(n),vec3(4.));
        a/=dot(a,vec3(1.));
        vec3 stone=texture(surface,p.zy*1.14).rgb*a.x+texture(surface,p.xz*1.14).rgb*a.y+
                   texture(surface,p.xy*1.14).rgb*a.z;
        st=vec2(p.z+.433*p.x,p.y-.263*p.x)*3.23;
        vec3 grains=texture(surface,st).rgb;
        vec3 sand=texture(surface,p.zy*7.31+p.xx*2.31).rgb;
        pigment=(stone*.53+grains*.31+sand*.16)*clamp(1.+1.96*(sand.r-grains.r),.77,1.17);
        pigment*=mix(1.,atlas.a,weight*.81)*vec3(.836,.858,.884);
    }
    if(finish==CARVED){
        vec3 w=pow(abs(n),vec3(3.3));
        w/=dot(w,vec3(1.));
        vec3 p=point-pivot;
        vec3 body=carvedGrain(p*.741,w);
        vec3 flecks=carvedGrain(p*2.31+.437,w);
        vec3 grain=carvedGrain(p*6.87+.218,w);
        pigment=(body*.27+flecks*.39+grain*.34)*clamp(1.+2.14*(grain.r-flecks.r),.771,1.176);
        pigment=mix(textureLod(surface,p.xy*.1,9.).rgb,pigment,.45);
        pigment*=mix(vec3(.729,.736,.769),vec3(1.071,1.045,1.013),smoothstep(.2,.9,albedo.r));
    }
    if(finish==ASHLAR||finish==LIME){
        float wash=texture(surface,vec2(point.x+point.z*.8,point.y*.48)*.137).r;
        float soil=1.-smoothstep(.04,.78+wash,point.y);
        // Dust and rain only mark the outside. Indoors the stone stays pale.
        float shelter=interior(point);
        pigment=mix(pigment,mix(textureLod(surface,st,9.).rgb,pigment,.5),shelter);
        pigment*=mix(vec3(.54,.493,.432)+shelter*vec3(.44,.45,.47),vec3(1.076,1.02,.96),smoothstep(.045,.28,wash))*(1.-.43*soil*(1.-shelter));
    }
    if(finish==VAULT)pigment=mix(textureLod(surface,st,9.).rgb,pigment,.3);
    float inside=interior(point);
    vec3 color=base*albedo*pigment;
    if(finish==QUARRY){color=base*albedo;}
    if(finish==GRANITO){
        vec2 seam=abs(fract(uv/vec2(.9,.62))-.5);
        float px=length(fwidth(uv));
        float line=smoothstep(.488-px,.5,seam.y)*(1.-smoothstep(.05,.3,px));
        // Each course came from another bench of the quarry.
        vec2 block=vec2(floor(uv.x/1.8+.5*mod(floor(uv.y/.62+.5),2.)),floor(uv.y/.62+.5));
        color*=.86+.24*mix(.5,lotNoise(block),1.-smoothstep(.1,.5,px));
        color=mix(color,color*vec3(1.05,.97,.86),field2(uv*.21));
        color*=(.84+.3*field2(uv*vec2(2.1,1.3)))*(1.-.45*line)*(1.-.22*smoothstep(.5,.8,field2(vec2(uv.x*7.,uv.y*.4))));
    }
    if(finish==SHAFT)color=honed(vec2(uv.x,point.y));
    if(finish==ENAMEL){
        float stain=field2(vec2(uv.x*3.1,uv.y*.6))*.6+field2(uv*5.)*.4;
        color*=.9+.16*stain;
    }
    if(finish==CERAMIC)color=mix(color,vec3(dot(color,vec3(.274,.587,.139))),.123);
    if(finish==CRAG){
        vec2 bank=vec2(point.x+.417*point.z,point.z+point.y*.612);
        float lichen=field2(bank*7.)*.57+field2(bank*17.)*.43;
        float wet=1.-smoothstep(.017,.206,point.y+lichen*.093);
        color*=mix(vec3(.872,.827,.763),vec3(.492,.573,.241),smoothstep(.53,.676,lichen));
        color*=1.-.617*wet;
    }
    if(finish==COPPER){
        float bright=smoothstep(.193,.433,albedo.r);
        vec3 verdigris=mix(vec3(.036,.119,.12),vec3(.157,.351,.278),
                            smoothstep(.102,.291,pigment.g-pigment.r*.317));
        color=mix(verdigris,pigment*vec3(1.36,1.03,.86),bright)*
              (.463+.97*max(albedo.g,albedo.r));
    }
    if(finish==VERDIGRIS){
        vec3 alloy=texture(surface,point.zy*.443+point.xx*.71).rgb;
        float pores=texture(roughnessMap,st*2.214).r;
        float exposed=smoothstep(.794,1.45,albedo.r);
        float stain=smoothstep(.06,.57,alloy.g+.248*pores);
        vec3 patina=mix(vec3(.024,.071,.062),vec3(.149,.325,.243),stain);
        color=mix(patina*(.43+pigment.g)*albedo.r,vec3(.391,.212,.065),exposed*(.45+.53*pores));
    }
    if(finish==FLOOR&&abs(point.y)<.016)color*=inlay(point);
    float r=clamp(rough*texture(roughnessMap,st).r,.155,1.);
    if(finish==CRAG)r=mix(.26,r,smoothstep(.018,.147,point.y));
    vec3 N=n;
    if(finish==VAULT)goldenVault(uv.y/4.1,color,r);
    // Vault undersides rise above the aisle roof, whose top is outdoors.
    if(point.y>30.4&&point.y<37.&&n.y<-.12&&point.z<-.5&&point.z>-90.)inside=max(inside,1.-smoothstep(21.,23.,abs(point.x)));
    if(finish==QUARRY){
        // Only the face turned to the room belongs to it. There the wall is
        // rendered smooth, the coarse courses are for the weather side.
        bool room=abs(n.x)>.5?n.x*point.x<0.:true;
        inside=room&&abs(point.x)<30.1&&point.y<31.5?inside:0.;
        if(inside<.5)quarried(uv,n,scale,.55,color,N);
        else color=albedo*vec3(.47,.44,.4)*(.9+.2*field2(point.xy*.7+point.z*.6));
    }
    if(finish==CARVED||finish==FAMILIA) N=cutNormal(n,(point-pivot)*3.62,.477);
    else if(finish==HONEYSTONE||finish==CHALKSTONE) N=cutNormal(n,point/scale,.681);
    else if(strength>0.) N=detailNormal(n,st,strength);
    if(finish==CARVED&&rough>.96)encrusted(uv,n,1.,color,N);
    float leafTransmission=1.;
    if(finish==LEAF&&uv.x>4.5&&uv.x<20.){
        bladeSurface(uv,color,N,r,leafTransmission);
        // No two crowns share one green. Drift in hue from tree to tree and
        // from bough to bough, and pull the pigment back from pure yellow.
        float crown=field2(point.xz*.071+3.7),bough=field2(point.xz*.43+point.y*.31);
        color*=mix(vec3(.80,.93,1.12),vec3(1.12,1.02,.86),clamp(.75*crown+.4*bough-.08,0.,1.));
        color=mix(vec3(dot(color,vec3(.25,.65,.1))),color,.83);
    }
    if(finish==LEAF&&uv.x>20.){
        // Raised pores and pale lenticels around the twig.
        vec2 skin=vec2(point.x+point.z*.541,point.y+.373*point.z);
        float grain=field2(skin*vec2(174.,259.));
        float flecks=field2(skin*vec2(236.,561.));
        float visible=1.-smoothstep(.0013,.009,length(fwidth(skin)));
        color*=.83+.34*grain;
        color+=vec3(.149,.096,.055)*visible*smoothstep(.72,.876,flecks);
        r=.759;
    }
    if(finish==GRASS){
        float root=field2(point.xz*.77+field2(point.xz*3.7)*.384);
        float dry=field2(point.xz*.24)*.41+.59*root;
        // Watered turf: worn patches turn to straw, never to orange.
        float turf=dot(color,vec3(.2126,.7152,.0722));
        vec3 fresh=mix(vec3(turf),color,.72)*vec3(.74,1.,.66);
        vec3 straw=turf*vec3(1.13,1.06,.63);
        color=mix(fresh,straw,.62*smoothstep(.42,.82,dry));
        color*=.851+.375*field2(point.xz*11.);
    }
    if(finish==LEAF&&uv.x>1.5&&uv.x<4.5){
        vec2 pad=uv-vec2(3.,0.);
        float radius=length(pad);
        float angle=atan(pad.y,pad.x);
        float tissue=field2(pad*16.1+pivot.xz);
        float ripeness=field2(pivot.xz*17.7);
        float spoke=angle*2.38732+.076*sin(angle*4.)+radius*.174;
        float fork=abs(fract(spoke)-.5);
        float capillary=abs(fract(radius*14.-fork*1.56+tissue*.47)-.5);
        float veins=(1.-smoothstep(.009,.045,fork))+
              (1.-smoothstep(.018,.107,capillary))*.31;
        veins*=smoothstep(.021,.173,radius)*(1.-smoothstep(.901,1.,radius));
        float dry=smoothstep(.947,1.034,radius+tissue*.06);
        float fleck=smoothstep(.693,.794,field2(pad*49.+point.xz)*.47+tissue*.53);
        color*=mix(vec3(.535,.637,.639),vec3(.974,.876,.594),ripeness);
        color*=.747+.362*tissue;
        color+=veins*vec3(.071,.089,.034)*.71;
        color=mix(color,vec3(.141,.071,.022),clamp(dry*.537+fleck*.662,0.,1.));
        r=.373+.18*tissue;
        N=normalize(n+vec3(.039*sin(spoke*6.2832),0.,.037*(tissue-.5)));
    }
    if(finish==BARK){
        vec2 grain=vec2(point.x+point.z*.557,point.y*.316);
        float crack=field2(grain*vec2(41.,13.)+field2(grain*10.)*.86);
        color*=mix(.714,1.027,smoothstep(.09,.374,crack));
    }
    if(finish==FAMILIA){
        weather(n,.417,color,N,r);
    }
    if(finish==DRESSED||finish==HONEYSTONE||finish==CHALKSTONE||finish==CRAG||finish==PAVERS){
        weather(n,finish==PAVERS?.341:(finish==HONEYSTONE||finish==CHALKSTONE?.511:.742),color,N,r);
    }
    if (finish==LIME||finish==ASHLAR||finish==CARVED) {
        weather(n,(1.-inside)*(finish==CARVED?.456:1.),color,N,r);
    }
    if(finish==DRESSED||finish==HONEYSTONE||finish==CHALKSTONE||finish==ASHLAR||finish==CARVED||finish==FAMILIA)color=montjuic(color,.8);
    if(finish==LIME)color=montjuic(color,mix(.8,.55,inside));
    if(finish==PAVERS){
        // Square cement tiles laid in fields, each with its own cast.
        vec2 cell=point.xz/.4;
        float px=max(.0001,length(fwidth(cell)));
        vec2 gap=.5-abs(fract(cell)-.5);
        float joint=(1.-smoothstep(.012,.022+px,min(gap.x,gap.y)))*min(1.,.03/px);
        float batch=mix(.5,lotNoise(floor(cell)),1.-smoothstep(.15,.7,px));
        color*=(.70+.13*batch+.10*field2(point.xz*.31))*(1.-.5*joint);
    }
    if(finish==PLAZA||finish==PAVERS)color=mix(color,dot(color,vec3(.31,.55,.14))*vec3(1.06,1.,.915),.82);
    if(finish==NEIGHBOURHOOD&&uv.x>=16.)color=urbanBay(color,n,V,r);
    else if(finish==NEIGHBOURHOOD){
        vec2 st=vec2(point.x+.786*point.z,point.y);
        float grain=field2(st*3.7);
        float mortar=field2(st*vec2(7.4,.682));
        color*=(.9+.133*grain+.078*mortar)*(.916+.174*variation.y);
        if(uv.x>6.5){
            r=.315;
            color+=vec3(.064,.086,.107)*smoothstep(-.05,.77,reflect(-V,N).y);
        }else if(uv.x>5.5){
            color=crownTint(color,n,N);
        }else if(uv.x<.5){
            color*=mix(vec3(.741,.696,.63),vec3(1.),smoothstep(.15,2.17+grain,point.y));
            color*=1.-.192*smoothstep(.65,.957,mortar);
            N=trowelled(n,r);
        }else if(uv.x<1.5){
            r=.246;
            color*=.678+.531*variation.x;
            vec3 reflectedRay=reflect(-V,n);
            float skyBand=smoothstep(.04,.53,reflectedRay.y+.217*variation.y);
            vec3 warm=vec3(.083,.044,.021);
            color+=mix(warm*variation.x,vec3(.116,.163,.223),skyBand)*(.589+.61*grain);
        }else if(uv.x<2.5)r=.443;
        else if(uv.x<3.5){
            vec2 tile=point.xz*3.42;
            vec2 lip=abs(fract(tile)-.5);
            color*=1.-.46*smoothstep(.438,.5,max(lip.x,lip.y))*clamp(.12/max(.001,length(fwidth(tile))),0.,1.);
        }else if(uv.x<4.5){
            float band=st.x*3.43;
            color=mix(color,vec3(.81,.726,.622),.947*step(.846,fract(band))*(1.-smoothstep(.067,.4,fwidth(band))));
        }else{
            color*=1.-.49*(1.-smoothstep(.09,.49,fwidth(st.y*13.)))*step(.753,fract(st.y*13.));
        }
    }
    if(finish==SHOPS)shopSurface(color,N,V,r);
    if(finish==STREET||finish==STREETDETAIL)streetFinish(color,N,r);
    // Relief finer than a pixel no longer turns the normal. Widen the highlight
    // instead, or it sparkles with every step.
    vec3 turnX=dFdx(N),turnY=dFdy(N);
    float spread=min(.5*(dot(turnX,turnX)+dot(turnY,turnY)),.18);
    r=sqrt(sqrt(min(1.,r*r*r*r+spread)));
    float ndl=max(dot(N,toSun),0.);
    float direct=visibility(skylight,sunMatrix,point+n*.033,.000047);
    vec3 city=abs((sunMatrix*vec4(point,1.)).xyz);
    float distant=smoothstep(.902,.996,max(max(city.x,city.y),city.z));
    if(distant>0.)direct=mix(direct,visibility(districtDepth,districtVP,point+n*.106,.000051),distant);
    if(finish==NEIGHBOURHOOD||finish==STREET||finish==STREETDETAIL||finish==SHOPS){
        vec3 reach=abs((districtVP*vec4(point,1.)).xyz);
        float outer=smoothstep(.85,.99,max(max(reach.x,reach.y),reach.z));
        if(outer>0.)direct=mix(direct,districtSun(n),outer);
    }
    // Blend into a finer projection around the palm shafts, mouldings and bronze work.
    vec3 edge=abs((entranceVP*vec4(point,1.)).xyz);
    float zone=1.-smoothstep(.83,.98,max(max(edge.x,edge.y),edge.z));
    if(zone>0.)direct=mix(direct,visibility(entranceDepth,entranceVP,point+n*.008,.000013),zone);
    bool sculpture=finish==CARVED||finish==FAMILIA||finish==HONEYSTONE||finish==CHALKSTONE;
    if(localShadow) direct=streetSun(direct,n);
    else if(sculpture||finish==LEAF||finish==BARK){
        vec3 q=abs((nicheVP*vec4(point,1.)).xyz);
        float detail=1.-smoothstep(.82,.984,max(q.x,q.y));
        vec3 offset=finish==LEAF?toSun*.004:n*.0024;
        if(detail>0.)direct=mix(direct,visibility(nicheDepth,nicheVP,point+offset,.0000034),detail);
    }
    float late=1.-smoothstep(.09,.57,toSun.y);
    vec3 sun=mix(vec3(1.,.869,.672),vec3(1.,.514,.19),late);
    vec3 irradiance=sun*direct*(1.65+.83*toSun.y);
    vec3 sky=skyDiffuse(N);
    if(inside>0.){
        vec3 stain=projection(point)*visibility(daylight,roomMatrix,point+n*.022,.000064);
        vec3 bounce=mix(vec3(.68,.23,.052),vec3(.05,.31,.73),smoothstep(-6.,6.,point.x));
        float aisle=clamp(abs(point.x)/22.5,0.,1.);
        float ambient=1.+.67*smoothstep(.25,.8,toSun.y);
        vec3 vault=ambient*(vec3(.112,.108,.104)+bounce*(.03+.33*aisle*aisle))*(.86+.21*N.y);
        float entrance=exp(-.19*abs(30.-point.x)-.15*abs(point.z+60.)-.10*point.y);
        vault+=vec3(.304,.267,.202)*entrance;
        sky=mix(sky,vault,inside);
        // Glass filters: a patch of sun keeps its hue even where it is bright.
        float glare=max(stain.r,max(stain.g,stain.b));
        vec3 hue=stain/max(glare,.001);
        stain*=hue*sqrt(hue);
        irradiance=mix(irradiance,stain*5.5+irradiance*.55,inside);
    }
    float shelter=1.;
    vec3 f0=mix(vec3(.039),color,metal);
    sky=ambientCube(n,sky,inside);
    // The white vault and pale floor pass daylight on many times over. The
    // probes hold a single bounce, so lift and neutralise what they return.
    sky=mix(sky,mix(sky,vec3(dot(sky,vec3(.3,.55,.15)))*vec3(1.05,1.,.93),.16)*1.42+.006,inside);
    if(finish==NEIGHBOURHOOD||finish==SHOPS||finish==STREETDETAIL||finish==STREET) {
        shelter=openSky(n);
        sky*=shelter;
    }
    float portico=exp(-.165*abs(point.x+34.)-.046*abs(point.z+60.))+
                   exp(-.171*abs(point.z-4.)-.054*abs(point.x));
    sky+=vec3(.151,.127,.105)*portico*(1.-smoothstep(9.,23.,point.y));
    // Sunlit paving returns ochre light to the shaded south porch.
    float south=exp(-.257*abs(point.z-4.)-.042*abs(point.x));
    float aperture=smoothstep(5.,8.,point.y)*(1.-smoothstep(12.,16.,point.y));
    sky+=vec3(.371,.298,.212)*south*aperture*(.33+max(dot(N,vec3(0.,-.61,.79)),0.))*smoothstep(.01,.72,toSun.y);
    if(sculpture&&rough<.96){
        // Estimate signed curvature in world units from the sculpted normal,
        // before applying the pore map. Exposed ridges polish, creases retain dust.
        vec3 dx=dFdx(point),dy=dFdy(point);
        float k=(dot(dx,dFdx(n))+dot(dy,dFdy(n)))/max(1.e-9,dot(dx,dx)+dot(dy,dy));
        float cavity=smoothstep(2.6,24.,-k);
        float polish=smoothstep(4.,31.,k);
        float close=1.-smoothstep(6.,28.,length(eye-point));
        color*=1.+(.076*polish-.184*cavity)*close;
        r=mix(r,max(.365,r*.731),polish*close);
        float edge=max(dot(n,vec3(-.533,.621,.574)),0.);
        vec3 skylightReturn=vec3(.519,.69,.942)*pow(edge,2.);
        vec3 pavingReturn=vec3(1.34,.914,.508)*pow(max(dot(n,vec3(.452,-.619,.642)),0.),2.);
        if(finish==CHALKSTONE){
            sky+=(skylightReturn*.65+pavingReturn*.53)*south*aperture*(.79+.42*toSun.y);
        }
        if(finish==HONEYSTONE){
            float west=exp(-.161*abs(point.x+34.)-.082*abs(point.z+60.));
            sky+=vec3(.157,.225,.318)*max(0.,dot(n,vec3(-.55,.797,.196)))*west;
            // Light from the western forecourt wraps beneath the brow
            // and the portico lintel, strongest towards the open plaza.
            float exposed=max(0.,dot(n,vec3(-.78,-.38,.409)));
            sky+=vec3(.418,.264,.143)*west*exposed*(1.-.69*cavity)*(.36+.64*late);
        }
    }
    float nv=max(dot(N,V),.0);
    vec2 split=splitSum(r,nv);
    vec3 mirrorShare=f0*split.x+split.y;
    // Rough metal passes light on between its facets before it leaves.
    vec3 again=1.+f0*(1./max(split.x+split.y,.05)-1.);
    vec3 R=reflect(-V,N);
    R=normalize(mix(R,N,r*r*.6));
    vec3 around=ambientCube(R,min(reflection(R,r),vec3(6.)),inside);
    around=mix(around*mix(1.,shelter,.8),around*1.35,inside);
    // Reflections cannot see through the surface they leave.
    around*=clamp(1.+1.4*dot(R,n),0.,1.);
    bool polished=!reflected&&point.y<.02&&(finish==FLOOR||finish==LAKE);
    vec3 indirect=sky*(1.-metal)*color*(1.-mirrorShare)+(polished?vec3(0.):around*mirrorShare*again);
    vec3 sunlit=((1.-metal)*color*(1.-fresnel(f0,dot(N,toSun))*.6)+pi*brdf(N,V,f0,r)*again)*irradiance*ndl;
    vec3 lit=indirect+sunlit+emission;
    if(finish==COPPER)lit+=color*.181;
    if(finish==GILT)lit+=color*.231;
    if(finish==VERDIGRIS)lit+=color*(.203+max(0.,-N.z)*.165);
    if(finish==LEAF&&uv.x>4.5&&uv.x<20.){
        // Two-sided leaf transmission. Occluded spray receives a diffuse
        // green bounce. Narrow glints stay coherent around curled edges.
        float through=pow(max(.0,dot(-V,toSun)),4.);
        float back=max(.0,-dot(N,toSun));
        float plane=smoothstep(16.6,17.,uv.x);
        float stiff=smoothstep(10.61,11.,uv.x)*(1.-smoothstep(13.,13.35,uv.x));
        float thickness=leafTransmission*mix(1.,.14,stiff);
        float scatter=(.162+.173*plane)*thickness;
        vec3 amber=mix(vec3(1.17,1.018,.492),vec3(1.193,1.083,.659),plane);
        lit+=color*amber*scatter*(.68+.62*max(n.y,.0));
        lit+=color*sun*amber*direct*thickness*back*(.594+1.721*through+.621*plane);
        // Blue skylight scattered by tissue, including the portion of the
        // tip that lies in the penumbra of a neighbouring leaf.
        lit+=plane*color*vec3(.193,.217,.314)*thickness*(1.-direct*.64);
        float sheen=pow(max(dot(reflect(-toSun,N),V),.0),23.);
        lit+=direct*sun*(.023+.074*sheen)*smoothstep(.11,.77,ndl);
    }
    if(cut>0.)lit*=vec3(.57,.65,.72);
    if(cut>0.)lit+=color*(.044+.39*direct*abs(dot(n,toSun)));
    float sunShare=clamp(dot(sunlit,vec3(.3,.6,.1))/max(dot(lit,vec3(.3,.6,.1)),.0001),0.,1.);
    if(polished){
        bool water=finish==LAKE;
        vec2 ripple=(N.xz-n.xz)*.031;
        if(water){
            // Coherent capillary waves bend the reflection in both axes.
            // The shallow margin loses depth and reflectivity over the silt.
            vec2 x=point.xz;
            float bank=length((x-vec2(82.,-60.))/vec2(12.,18.));
            float swell=field2(x*2.713+clock*vec2(.11,.07))*4.21;
            float rippleA=sin(dot(x,vec2(11.31,-5.77))+swell+clock*1.7);
            float rippleB=sin(dot(x,vec2(18.7,33.79))+swell*.634-clock*2.3);
            float rippleC=sin(dot(x,vec2(-9.3,68.39))+.997*rippleA+swell+clock*2.9);
            float shallow=smoothstep(.722,.996,bank+.037*field2(x*7.7));
            vec2 slope=vec2(rippleA*.83-rippleB*.26,rippleB+.41*rippleC);
            ripple=slope*(.0014+.0024*fresnel(vec3(.01),dot(n,V)).x)*(1.-shallow*.71);
            // Barcelona's park ponds are opaque with algae: drifting olive
            // clouds over a dull, yellowish green, never clear or blue.
            float algae=field2(x*.31+vec2(.004,-.003)*clock+.7*field2(x*.83));
            algae=smoothstep(.34,.86,.72*algae+.33*field2(x*1.9-.006*clock));
            vec3 murk=mix(vec3(.052,.066,.026),vec3(.128,.137,.047),algae);
            lit=mix(lit,murk*(.35+.9*direct*max(toSun.y,0.)+.35*sky),.86);
            lit=mix(lit,vec3(.14,.134,.077)*(.63+.64*field2(x*16.4)),shallow*.8);
            lit+=.018*vec3(.45,.62,.41)*smoothstep(.78,1.21,rippleA+.313*rippleC);
        }
        vec2 q=gl_FragCoord.xy/viewport+ripple;
        // The mirror image carries its own blurred copies. Rough stone reads a
        // coarser one, four taps hide the grid.
        float haze=water?.4:clamp(5.2*r,.6,4.);
        vec2 spreadUV=vec2(exp2(haze))*.42/vec2(textureSize(mirror,0));
        // What lies past the foot of a wall is just above it in the picture and can
        // never appear in the floor. Keep the blur from reaching over that line.
        if(!water)q.y-=2.4*spreadUV.y;
        vec3 mirrored=.25*(textureLod(mirror,q+spreadUV,haze).rgb+textureLod(mirror,q-spreadUV,haze).rgb+
              textureLod(mirror,q+vec2(spreadUV.x,-spreadUV.y),haze).rgb+textureLod(mirror,q+vec2(-spreadUV.x,spreadUV.y),haze).rgb);
        // The mirror image is not drawn from high above.
        if(water)mirrored=mix(mirrored,reflection(reflect(-V,n),.1),smoothstep(70.,110.,length(point-eye)));
        // Water returns two percent at right angles and everything at a grazing one.
        float facing=clamp(dot(n,V),0.,1.);
        vec2 gloss=splitSum(r,facing);
        float share=water?.02+.98*pow(1.-facing,5.):.052*gloss.x+gloss.y;
        lit=lit*(1.-share)+mirrored*share;
        sunShare*=1.-share;
        // Ripples live although the surface stays where it is, see resolve.frag.
        if(water){sunShare=0.;motion=vec2(1.e-6);}
    }
    float d=length(point-eye);
    lit+=inside*vec3(.0022,.0024,.0028)*smoothstep(12.,70.,d);
    lit=aerial(lit,-V,d);
    outColor=vec4(min(max(lit,vec3(0.)),vec3(200.)),sunShare);
}
