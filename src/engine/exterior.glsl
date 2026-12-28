// Optical depth increases first over the roofscape, then through the
// foothills. Warm aerosol highlights look toward the same sun as the glass.
// Air thins out with height and scatters blue more than red. What it adds is
// the light of the sky in that direction, so the last hills fade into it.
vec3 aerial(vec3 radiance,vec3 direction,float d){
    const float top=900.;
    float low=max(eye.y,0.)/top,rise=direction.y*d/top;
    float column=abs(rise)<.001?exp(-low):exp(-low)*(1.-exp(-clamp(rise,-9.,9.)))/rise;
    float reach=max(d-16.,0.)*(.000155+.00033*smoothstep(550.,3800.,d))*column;
    // Low maritime haze separates successive blocks below the skyline.
    float meanHeight=max(0.,eye.y+.5*d*direction.y);
    reach+=.095*smoothstep(95.,1040.,d)*exp(-meanHeight*.009)*hours.y;
    vec3 t=1.-exp(-reach*vec3(.79,1.,1.34));
    vec3 level=normalize(vec3(direction.x,max(direction.y,.035),direction.z));
    vec3 air=reflection(level,.62);
    // Haze scatters forwards: it glows around the sun.
    float c=dot(direction,toSun),g=.72;
    float haze=.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5);
    air+=mix(vec3(1.,.81,.56),vec3(1.,.47,.16),1.-smoothstep(.09,.57,toSun.y))*min(haze,1.4)*.34*hours.y;
    return mix(radiance,air,t);
}
float lotNoise(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float stripe(float center,float x,float w,float aa){
    return 1.-smoothstep(w-aa,w+aa,abs(x-center));
}
// One continuous chart per street front. The edge filter tracks both axes
// separately so oblique windows lose their vertical bars before the floor bands.
// Lamps behind the windows towards evening. They shine on their own, so they
// stay out of the pigment and are added to the finished light.
vec3 lampGlow=vec3(0.);
float duskNow(){return max(1.-smoothstep(.09,.2,toSun.y),smoothstep(0.,.25,hours.x));}
vec3 tenement(vec3 paint,vec3 n,vec3 v,vec2 plan,float lot,float style,bool ground,inout float roughness){
    vec2 cell=floor(plan),p=fract(plan);
    vec2 aa=clamp(.51*fwidth(plan),vec2(.001),vec2(.497));
    float a=max(aa.x,aa.y);
    float detail=1.-smoothstep(.067,.295,a);
    vec2 building=pivot.xz*.307+vec2(lot,lot*.831);
    float face=lotNoise(building);
    float age=lotNoise(building.yx+.661);
    float mixin=lotNoise(building+19.7);
    float day=lotNoise(cell+building);
    float blind=lotNoise(cell.yx+building+11.);
    bool gallery=style==1.||(style==3.&&face>.694);
    bool rear=style==3.;
    bool historic=style==0.||(style==2.&&face<.278);
    bool shop=ground&&cell.y<.5;
    float span=shop?.423:gallery?.401:rear?.218:.171+.116*face;
    float sill=shop?.04:gallery?.136:rear?.338:.143;
    float top=shop?.862:gallery?.856:.799+.063*mixin;
    float dx=abs(p.x-.5)-span;
    float rise=historic?.098*pow(min(1.,abs(p.x-.5)/span),2.):0.;
    float dy=max(sill-p.y,p.y+rise-top);
    float gap=max(dx,dy);
    float opening=(1.-smoothstep(-aa.x,aa.x,dx))*(1.-smoothstep(-aa.y,aa.y,dy));
    float mould=stripe(.0,gap,.036,a);
    float lintel=stripe(top+.046,p.y+rise,.027,aa.y)*(1.-smoothstep(.046,.086+aa.x,dx));
    float cornice=stripe(.956,p.y,.027,aa.y);
    float soil=field2(plan*vec2(1.21,.318)+building);
    float run=field2(plan*vec2(6.981,.621)+building);
    float water=smoothstep(.372,.76,soil*.695+run*.305);
    vec3 original=paint;
    paint*=mix(vec3(.83,.837,.866),vec3(1.19,1.081,.94),age);
    paint*=.936+.181*soil-.372*water*(.24+.85*mixin);
    if(ground)paint*=mix(.641,1.,smoothstep(.2,12.,point.y));
    vec3 stone=mix(paint,vec3(.764,.684,.563),.42);
    vec3 trim=gallery?mix(vec3(.815,.772,.687),vec3(.219,.192,.163),age):stone;
    paint=mix(paint,trim,min(1.,detail*(.753*mould+.812*lintel+cornice)));
    float joint=stripe(.878,p.y,.039,aa.y);
    paint*=1.-(gallery?.452:.211)*joint;

    // Recessed glass. Parallax moves the inner jamb and the shade cast
    // by the lintel independently of the flush shutter and balcony rail.
    vec3 tangent=vec3(n.z,0.,-n.x);
    vec2 offset=vec2(dot(v,tangent),v.y)*.069/max(.183,dot(n,v));
    vec2 q=p-offset;
    float reveal=stripe(.5,q.x,span-.013,aa.x)*stripe((top+sill)*.5,q.y,.5*(top-sill)-.023,aa.y);
    float reflectedSky=smoothstep(-.36,.081,reflect(-v,n).y+.237*(day-.44));
    vec3 pane=mix(vec3(.008,.008,.009),vec3(.145,.209,.245),reflectedSky*(.196+.798*day));
    pane+=vec3(.253,.201,.144)*smoothstep(.876,.938,day);
    float sash=stripe(.5,q.x,.014,aa.x);
    if(gallery)sash=max(sash,stripe(.5,fract(q.x*3.),.026,min(.49,aa.x*3.)));
    pane=mix(pane,trim,sash*.571*detail);
    float cover=blind<.482?.0:.063+.673*pow(blind,4.);
    float lowered=smoothstep(top-cover-aa.y,top-cover+aa.y,p.y);
    vec3 canvas=age<.341?vec3(.049,.132,.097):age<.617?vec3(.337,.246,.139):vec3(.663,.593,.468);
    pane=mix(pane,canvas*.713,lowered);
    float sun=max(.212,dot(toSun,n));
    float lit=1.-smoothstep(top-.074*toSun.y/sun-aa.y,top-.074*toSun.y/sun+aa.y,p.y);
    vec3 room=mix(pane,stone*.315,1.-reveal);
    room*=.59+.41*lit;
    paint=mix(paint,room,opening);
    lampGlow+=mix(vec3(.62,.36,.15),vec3(.5,.44,.36),step(.72,fract(day*9.7)))*(.25+.75*day*day)*step(.8,lotNoise(cell.yx*1.3+building+3.1))*opening*reveal*(1.-.75*lowered)*(1.-.7*sash*detail)*duskNow();
    roughness=mix(.91,.32,opening*reveal*(1.-lowered));

    if(!shop){
        float size=gallery?.5:rear?.282:span+.121;
        float width=gallery?1.:stripe(.5,p.x,size,aa.x);
        float deck=gallery?.119:rear?.257:.111;
        float lengthM=gallery?.291:rear?.118:.208;
        // Project the slab above down onto the wall and across the bay.
        float delta=fract(deck-p.y);
        float reach=min(.715,lengthM*toSun.y/sun);
        float depth=min(lengthM,delta*sun/max(.096,toSun.y));
        float proj=fract(p.x+dot(tangent,toSun)*depth/sun);
        float shadow=(gallery?1.:stripe(.5,proj,size,aa.x))*(1.-smoothstep(reach-aa.y,reach+aa.y,delta));
        paint*=1.-shadow*(.137+.525*smoothstep(.0,.391,dot(toSun,n)));
        float line=stripe(deck,p.y,gallery?.043:.027,aa.y);
        float rail=stripe(deck+.276,p.y,.018,aa.y);
        float grille=stripe(.5,fract(10.*p.x),.086,min(aa.x*10.,.5));
        float fence=stripe(deck+.138,p.y,.136,aa.y);
        vec3 iron=gallery&&age>.55?vec3(.156,.182,.181):vec3(.031,.032,.028);
        paint=mix(paint,iron,width*min(1.,rail+fence*(.182+.627*grille*detail)));
        paint=mix(paint,trim*1.18,width*line);
        float plant=smoothstep(.605,.701,run+.072*soil)*step(.56,day);
        paint=mix(paint,vec3(.073,.102,.029),plant*width*stripe(deck+.273,p.y,.115,aa.y));
        if(!rear&&day>.656&&mixin>.303){
            float sail=width*stripe(.706,p.y,.141,aa.y);
            vec3 cloth=face>.656?vec3(.576,.251,.079):face>.367?vec3(.313,.392,.223):vec3(.593,.548,.448);
            paint*=1.-.376*width*stripe(.514,p.y,.099,aa.y);
            paint=mix(paint,cloth*(.831+.178*detail*sin(p.x*68.)),sail);
        }
    }
    return mix(paint,original*(gallery?.519:.737),smoothstep(.236,.492,a));
}

// Upper chart bands store actual distance to the edges of wide blank
// party walls and terraces, rather than another row of windows.
vec3 urbanBay(vec3 paint,vec3 n,vec3 v,inout float roughness){
    if(uv.x>=8192.){
        vec2 q=vec2(mod(uv.x,16.),uv.y);
        if(uv.x>=16384.){
            vec2 edge=min(q,1.-q);
            float soot=field2(point.xz*.731);
            float dirt=field2(point.xz*.227);
            float seal=1.-smoothstep(.001,.127,min(edge.x,edge.y)+.017*soot);
            paint*=.764+.327*soot+.235*(dirt-.5)-.379*seal;
            vec2 joint=abs(fract(point.xz*.917)-.5);
            paint*=1.-.217*smoothstep(.429,.498,max(joint.x,joint.y))*
                         (1.-smoothstep(.098,.697,length(fwidth(point.xz))));
            return paint;
        }
        vec2 s=vec2(dot(point.xz,vec2(n.z,-n.x)),point.y);
        float run=field2(s*vec2(1.28,.181));
        float lime=field2(s*.261+run*.218);
        float patchy=smoothstep(.43,.733,lime*.64+run*.36);
        float joint=stripe(.298,fract(s.y*.306),.033,min(.49,fwidth(s.y)*.137));
        paint=mix(paint,paint*vec3(.782,.509,.423),patchy*.623);
        return paint*(.657+.267*run+.212*lime-.171*joint)*
               mix(.427,1.,smoothstep(.02,.283,q.y));
    }
    float lot=floor(uv.x/16.)-1.;
    return tenement(paint,n,v,vec2(mod(uv.x,16.),uv.y),lot,mod(lot,4.),true,roughness);
}
// The same map shades all blocks on both sides of the geometry transition.
// Offset along the facade first, to avoid self-shadowing on nearly vertical walls.
float streetSun(float distant,vec3 n){
    vec3 p=abs((nicheVP*vec4(point,1.)).xyz);
    float weight=1.-smoothstep(.74,.99,max(max(p.x,p.y),p.z));
    if(weight<=0.)return distant;
    float value=visibility(nicheDepth,nicheVP,point+n*.049,.000051);
    return mix(distant,value,weight);
}
float districtSun(vec3 n){
    vec3 q=(skylineVP*vec4(point,1.)).xyz;
    float edge=1.-smoothstep(.84,.995,max(abs(q.x),abs(q.y)));
    if(edge<=0.)return 1.;
    float shadow=visibility(skylineDepth,skylineVP,point+n*.87,.000079);
    return mix(1.,shadow,edge);
}
// Probe overhead obstructions at two scales. A narrow lane, a terrace under a
// penthouse and an exposed cornice should not all receive the same sky light.
float openSky(vec3 n) {
    vec3 p=point+vec3(n.x*2.2,.68,n.z*2.2);
    vec3 roof=(roofVP*vec4(p,1.)).xyz*.5+.5;
    float edge=1.-smoothstep(.394,.493,max(abs(roof.x-.5),abs(roof.y-.5)));
    if(edge<=0.)return 1.;
    vec2 v=n.xz*vec2(1.,-1.);
    vec2 ray=vec2(.89,.456);
    float freeSky=0.;
    for(int i=0;i<8;i++){
        float r=i<4?4.7:13.7;
        vec2 dir=ray+.78*v;
        vec3 tap=roof+vec3(dir*r/3300.,-r*.66/759.);
        freeSky+=texture(roofDepth,tap);
        ray=mat2(-.272,.962,-.962,-.272)*ray;
    }
    return 1.-edge*(1.-freeSky*.125)*.623;
}
vec3 crownTint(vec3 leaf,vec3 n,inout vec3 adjusted){
    vec2 p=vec2(point.x+.43*point.z,point.y+.81*point.z);
    float footprint=length(fwidth(p));
    float ball=field2(p*.81);
    float sprays=field2(p*2.961+ball*1.48);
    float crown=mix(ball,.55*ball+.45*sprays,1.-smoothstep(.15,1.37,footprint));
    float flecks=field2(p*11.73)*(1.-smoothstep(.063,.47,footprint));
    adjusted=normalize(n+.55*vec3(sprays-.53,ball-.534,field2(p.yx*1.334)-.56));
    leaf*=mix(vec3(.328,.397,.359),vec3(1.457,1.358,.86),smoothstep(.231,.824,crown));
    return leaf*(.866+.448*flecks);
}
// In the lobby chart uv.y is continuous distance along one lobby wall.
// Intersect a shallow room behind the glass. Both mullions and canopy
// project in front of the image, so the virtual ceiling meets the real one.
vec3 lobbyGlass(vec3 pigment,vec3 n,vec3 v){
    vec3 tangent=vec3(-n.z,0.,n.x);
    vec2 face=vec2(uv.y,point.y);
    float front=clamp(dot(n,v),.02,1.);
    vec2 slope=-vec2(dot(v,tangent),v.y)/front;
    float h=slope.y>0.?6.08:0.;
    float depth=min(6.8,abs(h-face.y)/max(.001,abs(slope.y)));
    vec2 p=face+slope*depth;
    float edge=fwidth(p.x);
    float lath=stripe(.5,fract(p.x*5.2),.352,clamp(edge*2.6,.002,.48));
    float post=stripe(.5,fract(p.x*.164),.038,clamp(edge*.082,.002,.48));
    float lamp=stripe(.52,fract(p.x*.488),.013,clamp(edge*.244,.002,.48));
    vec3 wall=mix(vec3(.054,.033,.019),vec3(.21,.104,.042),lath);
    wall=mix(wall,pigment*.311,post);
    wall*=.46+.63*smoothstep(.12,2.8,p.y);
    wall+=vec3(1.73,.826,.276)*lamp*stripe(4.14,p.y,1.41,.15);
    vec2 slab=vec2(p.x*.39,depth*.36);
    vec2 joint=abs(fract(slab)-.5);
    vec3 floorTile=vec3(.082,.088,.083)*(.76+.34*lotNoise(floor(slab)));
    floorTile*=1.-.42*smoothstep(.469,.499,max(joint.x,joint.y));
    vec3 soffit=vec3(.051,.043,.032)+vec3(1.8,1.18,.634)*lamp;
    vec3 inside=mix(h>0.?soffit:floorTile,wall,smoothstep(6.6,6.8,depth));
    // A line of lighter stone bays for the reflected street, an uninterrupted
    // sky over the quay. Fade the reflected ground on downward rays.
    float shore=step(2330.,point.z);
    vec2 range=face+slope*19.;
    vec2 cell=range*vec2(.324,.289);
    vec2 aa=clamp(fwidth(cell)*.5,vec2(.001),vec2(.5));
    float aperture=stripe(.5,fract(cell.x),.235,aa.x)*stripe(.43,fract(cell.y),.315,aa.y);
    float roof=(1.-shore)*(14.+12.*lotNoise(vec2(floor(range.x*.037),7.1)));
    vec3 street=vec3(.227,.181,.136)*(1.-aperture*.77);
    vec3 sky=mix(vec3(.55,.67,.787),vec3(.134,.281,.511),smoothstep(.0,.87,-v.y));
    vec3 reflectedLight=mix(street,sky,smoothstep(roof-.2,roof+.25,range.y));
    reflectedLight=mix(vec3(.118,.117,.109),reflectedLight,smoothstep(-1.,.03,-v.y));
    float dust=field2(face*vec2(23.9,6.61));
    vec3 pane=mix(inside,reflectedLight,.27+.61*pow(1.-front,3.))*vec3(.72,.92,1.2);
    // Screen-printed safety bands at two heights.
    float frit=stripe(.5,fract(face.x*6.2),.21,clamp(.5*fwidth(face.x)*6.2,.002,.48));
    float stripeAA=clamp(fwidth(face.y)*.5,.001,.18);
    float band=stripe(1.41,face.y,.035,stripeAA)+stripe(.884,face.y,.018,stripeAA);
    return pane*(.925+.121*dust)+vec3(.43,.48,.477)*band*frit;
}
vec3 coastline(vec3 n,vec3 v){
    float d=length(eye-point);
    vec3 pigment=albedo;
    vec3 N=n;
    float spec=0.;
    if(uv.x<-.5){
        pigment=lobbyGlass(pigment,n,v);
        spec=.085*pow(1.-clamp(dot(n,v),0.,1.),3.);
    }else if(uv.x>5.5){
        pigment=crownTint(pigment,n,N);
    }else if(uv.x>1.5&&uv.x<2.5){
        float pine=field2(point.xz*.035)+.257*field2(point.xz*.089);
        float ridge=field2(point.xz*.0037);
        pigment*=.285+.734*pine+.25*ridge;
        pigment*=.635+.432*smoothstep(18.,340.,point.y);
        // Pine wood broken by dry grass, bare rock and scattered crowns.
        float wood=smoothstep(.3,.62,.6*field2(point.xz*.012)+.45*pine);
        float crowns=mix(1.,.55+.75*field2(point.xz*.17),1.-smoothstep(1500.,4200.,d));
        pigment=mix(vec3(.205,.176,.108)*(.8+.5*ridge),vec3(.045,.066,.036)*crowns*1.25,wood);
        N=normalize(n+.28*vec3(pine-.627,0.,ridge-.49));
        if(d<250.){
            // Turned axes, so the lattice of the noise never shows in the sand.
            vec2 g=mat2(.8,.6,-.6,.8)*point.xz;
            float fine=1.-smoothstep(4.,22.,d);
            float grain=.32+.3*field2(g*3.1)+.3*field2(point.zx*7.7+3.)+.55*fine*field2(g*41.)*field2(point.xz*67.)*2.;
            float dunes=field2(point.xz*.61+ridge);
            float sand=1.-smoothstep(-2.,-.14,point.y);
            // Footprints and wind have dimpled the dry sand.
            float dimple=field2(point.xz*2.3)*field2(g*3.7+9.);
            float wash=.16*sin(dot(point.xz,vec2(.21,.07))+2.*dunes)+.1*sin(clock*.55+dunes*4.);
            float shore=point.y+12.;
            float wet=1.-smoothstep(.25,.95,shore+.22*dunes+wash);
            float foam=(1.-smoothstep(.03,.16,abs(shore-.24-wash)))*smoothstep(.3,.62,field2(point.xz*3.1+clock*.12)+.3*field2(g*11.));
            vec3 beach=vec3(.54,.392,.233)*(.72+.3*grain+.2*dunes-.34*dimple)*(1.-.58*wet);
            beach=mix(beach,vec3(.72,.74,.73),foam*.85);
            spec+=sand*wet*(1.-foam)*(.02+.4*pow(1.-clamp(dot(n,v),0.,1.),4.));
            vec3 hillside=pigment*(.44+.53*grain+.38*dunes);
            pigment=mix(pigment,mix(hillside,beach,sand),1.-smoothstep(94.,250.,d));
            N=normalize(N+mix(.13,.42,sand*(1.-wet)*fine)*vec3(grain-.6+dimple-.25,0.,dunes-.5+field2(g*2.9)-.5));
        }
    }else if(uv.x>4.5||(uv.x>.5&&uv.x<1.5)){
        // Heights count down from each actual parapet. Ratios between the
        // vertex pigments identify the lot even on walls darkened at the base.
        float x=dot(point.xz,vec2(n.z,-n.x));
        float key=lotNoise(floor(albedo.rg/max(.001,albedo.b)*37.+.47));
        float style=uv.x>4.5?(key>.377?1.:3.):(key>.538?2.:0.);
        float bay=mix(.285,.366,step(4.5,uv.x))*(.824+.311*key);
        vec2 plan=vec2(x*bay+key*3.,-uv.y*.307);
        float rough=.9;
        pigment=tenement(pigment,n,v,plan,floor(key*139.),style,false,rough);
        float cap=1.-smoothstep(.126,.493,uv.y);
        pigment=mix(pigment,vec3(.582,.498,.397),cap*.865);
        spec=(.916-rough)*.097*key;
    }else if(uv.x>2.5){
        // Layered glass. Integrate the mullions when a pane becomes subpixel.
        bool oval=uv.x<3.5;
        float arc=oval?atan(n.z,n.x)*14.0056:dot(point.xz,vec2(n.z,-n.x))*.53;
        float row=point.y*(oval?.316:.292);
        vec2 cell=vec2(arc,row);
        float aa=clamp(.39*length(fwidth(cell)),.002,.5);
        float board=1.-smoothstep(.214,.5,aa);
        float band=stripe(.92,fract(row),.069,aa);
        float joint=stripe(.5,fract(arc),.072,aa);
        float pane=lotNoise(floor(cell)+.61);
        float mask=max(band,joint)*board;
        vec3 R=reflect(-v,n);
        float sky=smoothstep(-.36,.15,R.y);
        float glint=pow(max(dot(R,toSun),.0),72.);
        float change=mix(.934,.479+.748*pane+.196*step(.78,pane),board);
        // Shift the office blinds by floor, with vertical spandrels and
        // intermittent double-height service levels below the lift crowns.
        if(!oval){
            float level=lotNoise(vec2(floor(row),pivot.x*.416));
            float mullion=stripe(.52,fract(arc*.25),.061,min(aa*.25,.5));
            change*=.871+.225*level-.271*step(.903,level)+mullion*.227;
            pigment*=mix(vec3(.438,.488,.523),vec3(.841,.937,1.),smoothstep(-.05,.16,R.y));
            pigment+=vec3(.13,.102,.057)*step(.85,pane)*board;
        }
        // Offices that are still at work, and cleaners.
        // Whole floors stay lit together, single rooms burn beside them.
        float busy=lotNoise(vec2(floor(row)*1.7,pivot.x*.31+floor(arc*.125)));
        float awake=max(step(.88,fract(pane*7.3)),step(.8,busy)*step(.25,pane));
        lampGlow+=vec3(.4,.29,.165)*(.55+.45*pane)*mix(.26,awake,board)*(1.-.8*mask)*hours.x;
        pigment*=change*(.86+.063*sin(row*2.1));
        pigment=mix(pigment,vec3(.112,.228,.352),.22*sky);
        pigment=mix(pigment,vec3(.426,.425,.419),mask*(oval?.45:.267));
        spec+=glint*.928+sky*(.029+.089*pow(1.-max(.0,dot(v,n)),3.))*(.53+.87*change);
    }else{
        float tile=field2(point.xz*.175);
        float roofTint=field2(point.xz*.063);
        pigment*=.697+.243*tile+.138*roofTint;
        if(abs(point.y)<.01 && n.y>.9){
            vec2 slab=point.xz*vec2(.791,1.582);
            vec2 seam=abs(fract(slab)-.5);
            float joint=smoothstep(.478,.499,max(seam.x,seam.y));
            float wear=field2(point.xz*8.4)*.21+.16*field2(point.xz*47.);
            pigment*=.67+wear+.24*lotNoise(floor(slab))-.41*joint*(1.-smoothstep(.045,.35,length(fwidth(slab))));
        }
    }
    vec3 sky=skyDiffuse(N);
    float shelter=openSky(n);
    float shadow=districtSun(n);
    float light=max(dot(N,toSun),0.)*(localShadow?streetSun(shadow,n):shadow);
    vec3 diffuse=sky*shelter+daystar()*light;
    float dim=1.-.97*hours.x;
    if(hours.x>0.&&(uv.x<1.5||uv.x>2.5))diffuse+=hours.x*streetGlow(point.y,d,0.)*(uv.x>5.5?.35:1.);
    return aerial(pigment*diffuse+lampGlow+spec*vec3(.821,.909,1.)*(.42+light)*dim,-v,d);
}
