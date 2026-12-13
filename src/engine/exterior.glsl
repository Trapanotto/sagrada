// Optical depth increases first over the roofscape, then through the
// foothills. Warm aerosol highlights look toward the same sun as the glass.
vec3 aerial(vec3 radiance,vec3 direction,float d){
    float low=1.-smoothstep(.1,.63,toSun.y);
    float glare=pow(max(dot(direction,toSun),0.),5.);
    float t=1.-exp(-max(d-16.,0.)*(.000097+.000153*smoothstep(550.,3800.,d)));
    vec3 air=mix(vec3(.235,.342,.491),vec3(.471,.57,.707),smoothstep(680.,4600.,d));
    air+=vec3(.353,.194,.076)*glare+low*vec3(.175,.019,-.087);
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
// Local bay coordinates continue around the chamfered corner. Window reveals,
// cloth awnings, metal rails and shutters fade out at their own pixel sizes.
vec3 urbanBay(vec3 paint,vec3 n,vec3 v,inout float roughness){
    float lot=floor(uv.x/16.)-1.;
    float style=mod(lot,4.);
    vec2 plan=vec2(mod(uv.x,16.),uv.y);
    vec2 index=floor(plan);
    vec2 p=fract(plan);
    float a=clamp(max(fwidth(uv.x),fwidth(uv.y))*.51,.001,.5);
    float detail=1.-smoothstep(.041,.271,a);
    vec2 tile=index+vec2(lot,lot*.347);
    float seed=lotNoise(tile), face=lotNoise(vec2(lot,48.592));
    bool shop=index.y<.5;
    float span=shop?.372:style==1.?.379:style==3.?.214:.186+face*.087;
    float sill=shop?.041:style==3.?.376:.19;
    float top=shop?.84:.821;
    float dx=abs(p.x-.5)-span;
    float dy=max(sill-p.y,p.y-top);
    float distanceToEdge=max(dx,dy);
    float band=1.-smoothstep(-a,a,distanceToEdge);
    float concrete=stripe(.918,p.y,.026,a);
    float lintel=stripe(.856,p.y,.025,a)*(1.-smoothstep(.049,.079,dx));
    float weather=field2((plan+lot)*vec2(2.041,.434));
    paint*=.683+.319*weather+.114*face;
    paint*=mix(.626,1.,smoothstep(-.1,15.,point.y));
    paint*=1.+.23*concrete+.276*lintel;
    paint*=1.-.344*stripe(.882,p.y,.033,a);
    vec3 ledge=paint*vec3(1.28,1.23,1.18)+.029;
    paint=mix(paint,ledge,(1.-smoothstep(.014,.044+a,abs(distanceToEdge)))*.71*detail);
    vec2 parallax=(vec2(dot(v,vec3(n.z,0.,-n.x)),v.y)*.043)/max(.235,dot(n,v));
    float mask=smoothstep(-a,.046+a,span-abs(p.x-.5+parallax.x))*
        smoothstep(-a,.053+a,min(p.y-sill+parallax.y,top-p.y-parallax.y));
    float refl=smoothstep(-.16,.04,reflect(-v,n).y)*(.167+seed*.833);
    vec3 interior=mix(vec3(.012,.014,.016),vec3(.067,.111,.15),refl);
    if(seed>.893)interior+=vec3(.109,.079,.058);
    float blind=seed<.368?.0:.13+.643*pow(seed,4.);
    float screen=smoothstep(top-blind-a,top-blind+a,p.y);
    vec3 shade=mix(vec3(.097,.128,.122),vec3(.48,.422,.34),lotNoise(tile.yx));
    interior=mix(interior,ledge*.533,stripe(.5,p.x,.012,a)*.68*detail);
    interior=mix(interior,shade*(.906+.094*sin(110.*p.y)*detail),screen);
    interior*=.24+.76*mask;
    paint=mix(paint,interior,band);
    roughness=mix(.893,.369,band*(1.-screen));
    if(!shop&&style!=3.){
        float balcony=style==1.?1.:stripe(.5,p.x,span+.122,a);
        float rail=stripe(.417,p.y,.017,a);
        float pickets=stripe(.5,fract(10.*p.x),.083,min(a*10.,.5))*
                      stripe(.291,p.y,.116,a);
        paint*=1.-.463*balcony*stripe(.099,p.y,.071,a);
        paint=mix(paint,ledge,balcony*stripe(.169,p.y,.032,a));
        paint=mix(paint,vec3(.031,.026,.021),detail*balcony*min(rail+.894*pickets,1.));
        if(seed>.754&&face>.38){
            float awning=balcony*stripe(.658,p.y,.119,a);
            vec3 canvas=face>.68?vec3(.497,.227,.099):vec3(.238,.298,.194);
            paint=mix(paint,canvas*(1.+detail*.22*sin(70.*p.x)),awning);
        }
    }
    return mix(paint,ledge*.42,1.-smoothstep(.39,.62,1.-a));
}
void bladeSurface(vec2 coords, inout vec3 albedoLeaf,inout vec3 normalLeaf,inout float r){
    float group=floor((coords.x+1.5)/3.);
    vec2 q=vec2(coords.x-3.*group,coords.y);
    float x=abs(q.x),v=clamp(q.y,0.,1.);
    float aa=clamp(length(fwidth(q)),.0008,.52);
    float crisp=1.-smoothstep(.064,.28,aa);
    float seed=lotNoise(floor(16.*pivot.xz));
    float stain=field2(q*vec2(4.,7.)+pivot.xz);
    float wax=field2(q*vec2(15.,24.)+seed);
    float central=1.-smoothstep(.005,.044+aa*.36,x);
    float lobe=v*7.-x*2.11-.56*x*x+stain*.102;
    float fine=abs(fract(lobe)-.5);
    float side=1.-smoothstep(.018,.081,fine);
    float fibre=sin(q.x*64.+.917*stain+v*3.);
    float margin=smoothstep(.812,.991,x+stain*.075);
    float dryness=smoothstep(.57,.93,wax*.33+stain*.43+.16*margin+.219*v);
    vec3 ground=albedoLeaf;
    if(group>5.5){
        // The five primaries fan out from the petiole, branching towards
        // the serrations. Distances are in fractions of the leaf length.
        vec2 p=vec2(x*.518,q.y);
        vec2 a=vec2(.444,.745),b=vec2(.513,.32);
        float spine=p.x;
        vec2 branch=vec2(0.,1.);
        vec2 pa=p-a*clamp(dot(a,p)/dot(a,a),0.,1.);
        vec2 pb=p-b*clamp(dot(b,p)/dot(b,b),0.,1.);
        if(dot(pa,pa)<spine*spine){spine=length(pa);branch=normalize(a);}
        if(dot(pb,pb)<spine*spine){spine=length(pb);branch=normalize(b);}
        float along=dot(branch,p);
        float transverse=dot(vec2(branch.y,-branch.x),p);
        float width=mix(.013,.0036,smoothstep(.0,.89,along));
        float midrib=1.-smoothstep(width*.23,width+aa*.24,spine);
        float fork=abs(fract((along-.714*abs(transverse)+.019*stain)*12.2)-.5);
        float second=(1.-smoothstep(.0,.066+aa*1.21,fork))*(1.-smoothstep(.034,.136,spine));
        float veins=max(midrib,.478*second)*crisp;
        float edge=smoothstep(.093,.165,spine+.052*(stain-.53));
        float freckles=smoothstep(.64,.82,field2(vec2(p.x*1.62,p.y)*39.27+seed)*.48+wax*.52);
        ground*=mix(vec3(.853,.916,.721),vec3(1.28,1.21,1.),stain);
        ground*=.975+.151*(wax-.48)+.081*crisp*cos(transverse*67.+.3*fork);
        ground=mix(ground,ground*vec3(1.45,1.18,.92)+vec3(.054,.062,.017),veins);
        ground=mix(ground,vec3(.26,.11,.019),crisp*freckles*(.36+edge*.59));
        float relief=(.034*second+.083*midrib+.023*stain)*crisp;
        vec3 slope=cross(dFdy(point),normalLeaf)*dFdx(relief)+cross(normalLeaf,dFdx(point))*dFdy(relief);
        float det=dot(dFdx(point),cross(dFdy(point),normalLeaf));
        normalLeaf=normalize(normalLeaf-.00092*sign(det)*slope/max(abs(det),.00000005));
        r=.548+.142*wax-.126*veins;
    }else if(group<2.5){
        ground*=mix(vec3(.771,.833,.591),vec3(1.193,1.17,.934),v);
        ground*=.73+.36*stain+.123*wax;
        ground+=vec3(.069,.085,.033)*(central+.49*side*(1.-x))*crisp;
        ground=mix(ground,vec3(.201,.086,.017),.79*dryness);
        r=.531+.239*wax;
    }else if(group<3.5){
        ground*=.678+.389*v+.241*stain+.113*fibre*crisp;
        ground=mix(ground,vec3(.291,.159,.057),smoothstep(.77,1.061,v+.14*(stain-.4))*.811);
        ground+=.046*central*crisp;
        r=.469+.229*wax;
    }else if(group<4.5){
        ground*=.524+.346*stain+.16*v+.081*fibre*crisp;
        ground+=vec3(.021,.059,.061)*wax;
        ground=mix(ground,vec3(.352,.237,.109),margin*.783);
        r=.407+.165*stain;
    }else{
        ground*=mix(vec3(.716,.51,.26),vec3(1.042,1.01,.998),smoothstep(.061,.69,v));
        ground*=.883+.153*wax+.057*fibre*crisp;
        r=.516;
    }
    albedoLeaf=ground;
    normalLeaf=normalize(normalLeaf+vec3(fibre,stain-.5,side-.5)*.057*crisp);
}

// The same map shades all blocks on both sides of the geometry transition.
// Offset along the facade first, to avoid self-shadowing on nearly vertical walls.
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
vec3 coastline(vec3 n,vec3 v){
    float d=length(eye-point);
    vec3 pigment=albedo;
    vec3 N=n;
    float spec=0.;
    float late=1.-smoothstep(.09,.57,toSun.y);
    vec3 sun=mix(vec3(1.,.869,.672),vec3(1.,.514,.19),late);
    if(uv.x>5.5){
        pigment=crownTint(pigment,n,N);
    }else if(uv.x>1.5&&uv.x<2.5){
        float pine=field2(point.xz*.035)+.257*field2(point.xz*.089);
        float ridge=field2(point.xz*.0037);
        pigment*=.285+.734*pine+.25*ridge;
        pigment*=.635+.432*smoothstep(18.,340.,point.y);
        N=normalize(n+.28*vec3(pine-.627,0.,ridge-.49));
    }else if(uv.x>4.5||(uv.x>.5&&uv.x<1.5)){
        // In metres below the eaves, continuous with the real terrace heights.
        float horizontal=dot(point.xz,vec2(n.z,-n.x));
        float dense=step(4.5,uv.x);
        float seed=lotNoise(floor(albedo.rg/max(.001,albedo.b)*36.+.5));
        vec2 coord=vec2(horizontal*mix(.289,.39,dense)+seed*7.,uv.y*.31);
        vec2 ff=fract(coord);
        float a=clamp(.38*max(fwidth(coord.x),fwidth(coord.y)),.003,.497);
        float detail=1.-smoothstep(.202,.479,a);
        float shutter=lotNoise(floor(coord)+seed);
        float window=stripe(.5,ff.x,.185+seed*.095,a)*stripe(.49,ff.y,.287,a);
        float frame=stripe(.799,ff.y,.047,a);
        float wing=stripe(.49,ff.x,.344,a);
        float balcony=wing*frame*step(.48,seed);
        vec3 glass=mix(vec3(.022,.036,.052),vec3(.103,.164,.172),shutter);
        glass=mix(glass,pigment*.64,smoothstep(.736,.973,shutter));
        vec3 wall=mix(pigment,glass,window);
        wall*=1.-.303*wing*stripe(.894,ff.y,.079,a);
        wall+=.113*balcony;
        float parapet=1.-smoothstep(.12,.51,uv.y);
        pigment=mix(pigment*(.67+.146*seed),wall,detail)+.074*parapet;
        pigment*=.892+.18*field2(point.xz*.024);
        spec=window*step(.87,shutter)*detail*.09;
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
        float change=mix(1.,.65+.53*pane+.176*step(.78,pane),board);
        pigment*=change*(.86+.063*sin(row*2.1));
        pigment=mix(pigment,vec3(.112,.228,.352),.22*sky);
        pigment=mix(pigment,vec3(.426,.425,.419),mask*.61);
        spec+=glint*.928+sky*(.046+.124*pow(1.-max(.0,dot(v,n)),3.))*(.53+.87*change);
    }else{
        float tile=field2(point.xz*.175);
        float roofTint=field2(point.xz*.063);
        pigment*=.697+.243*tile+.138*roofTint;
    }
    vec3 sky=mix(vec3(.215,.18,.159),vec3(.439,.565,.773),N.y*.5+.5)*(1.-late*.37);
    float shelter=openSky(n);
    float light=max(dot(N,toSun),0.)*districtSun(n);
    vec3 diffuse=sky*shelter+sun*(1.65+.83*toSun.y)*light;
    return aerial(pigment*diffuse+spec*vec3(.821,.909,1.)*(.42+light),-v,d);
}
