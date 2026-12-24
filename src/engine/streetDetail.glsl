// Material charts are in metres. Overlay meshes use two units of U per
// finish, independently of the scale of an individual stripe or paving bay.
float roadBand(float x,float halfWidth,float aa) {
    return 1.-smoothstep(max(0.,halfWidth-aa),halfWidth+aa,abs(x));
}

vec3 streetBump(vec3 n,float height) {
    vec3 dx=dFdx(point),dy=dFdy(point);
    vec3 u=cross(dy,n),v=cross(n,dx);
    float det=dot(dx,u);
    return normalize(n-sign(det)*(u*dFdx(height)+v*dFdy(height))/max(abs(det),1.e-8));
}

void streetFinish(inout vec3 color,inout vec3 normal,inout float roughness){
    vec2 st=point.xz;
    float footprint=max(.0001,length(fwidth(st)));
    float close=1.-smoothstep(.018,.17,footprint);
    if(finish==STREET){
        // Broad tar patches and erosion crossing the repeating road texture.
        float old=field2(st*.113)+.38*field2(st*.52);
        float specks=field2(st*24.);
        float subsoil=field2(st*2.42+.14*specks);
        float wear=old+.19*subsoil;
        color*=mix(vec3(.69,.72,.77),vec3(1.38,1.32,1.19),smoothstep(.27,1.03,wear));
        color*=1.+close*(.47*(specks-.5)+.28*(subsoil-.5));
        // Weathered bitumen is grey. The scan was taken on dusty ground.
        color=mix(color,dot(color,vec3(.3,.56,.14))*vec3(.98,1.,1.035),.93)*.66;
        roughness=clamp(roughness+.22*(wear-.76),.36,.98);
        // Trenches were cut for pipes and closed with newer, darker asphalt.
        vec2 lot=vec2(st.x*.79+st.y*.61,st.y*.79-st.x*.61)/11.;
        lot=mat2(.79,.61,-.61,.79)*lot;
        vec2 field=floor(lot);
        float chance=lotNoise(field+31.);
        if(chance>.55){
            vec2 size=vec2(.5+2.6*lotNoise(field+5.),.4+.9*lotNoise(field+17.));
            if(chance>.78)size=size.yx;
            vec2 off=(fract(lot)-.5-.4*(vec2(lotNoise(field+2.),lotNoise(field+3.))-.5))*11.;
            float away=max(abs(off.x)-size.x,abs(off.y)-size.y)+.03*(field2(st*5.)-.5);
            float patch_=1.-smoothstep(-footprint,footprint,away);
            float rim=roadBand(away,.028,footprint);
            color*=1.-patch_*(.2+.24*lotNoise(field+23.))-.34*rim*close;
            roughness=mix(roughness,.8,patch_*.5);
        }
        // Cracks run along the lanes and have been sealed with bitumen.
        vec2 run=st*.19+.13*vec2(field2(st*.8),field2(st*.8+7.))+.02*specks;
        float crack=abs(field2(run)-.5)/.19;
        float broken=smoothstep(.45,.6,field2(st*.33+3.));
        color*=1.-.5*broken*close*roadBand(crack,.045,footprint*.8);
        return;
    }
    float tag=floor(uv.x*.5);
    vec2 chart=vec2(uv.x-tag*2.,uv.y);
    float fleck=field2(st*69.);
    float soil=field2(st*.72)+.31*field2(st*6.37);
    float grit=mix(.5,fleck,1.-smoothstep(.003,.03,footprint));
    if(tag<.5){
        // Four-lobed panot, a central ring, shallow weathered joints and
        // a different cast for each concrete tile, including the edge cuts.
        vec2 cell=st*5.;
        vec2 p=fract(cell)-.5;
        float aa=min(.35,footprint*2.4);
        vec2 lobe=abs(p)-.177;
        float petal=length(lobe)-.182;
        float flower=abs(petal);
        float heart=abs(length(p)-.139);
        float channel=roadBand(min(heart,flower),.017,aa)*close;
        float joint=roadBand(.5-max(abs(p.x),abs(p.y)),.011,aa)*close;
        float casting=lotNoise(floor(cell));
        float mottling=field2(st*14.3);
        float shade=1.-(.17+.12*soil)*(1.-smoothstep(.0,.21,chart.x));
        vec3 cement=mix(vec3(.257,.226,.191),vec3(.356,.323,.283),casting);
        float chip=smoothstep(.7,.91,grit)*.23;
        color=cement*shade*(.72+.26*soil+.17*mottling+.19*(grit-.5)-chip);
        color*=1.-.46*joint-.24*channel;
        normal=streetBump(normal,-.00265*joint-.00181*channel+.00035*grit);
        roughness=.83+.13*grit;
    }else if(tag<1.5){
        // Granite nosing and the darker storm gutter at road level.
        float along=length(st-pivot.xz);
        float phase=fract(along*1.181);
        float joint=roadBand(min(phase,1.-phase),.005,footprint)*close;
        float flake=field2(st*18.);
        float gutter=smoothstep(.009,.025,chart.y);
        vec3 baseColor=mix(vec3(.348,.323,.283),vec3(.094,.081,.067),gutter);
        float runoff=roadBand(chart.y-.038,.016,.009+footprint);
        color=baseColor*(.75+.17*soil+.17*flake+.37*(grit-.5));
        color*=1.-.52*joint-.41*runoff;
        normal=streetBump(normal,-.003*joint+.00054*grit);
        roughness=mix(.82,.46,gutter);
    }else if(tag<4.5 || (tag>6.5 && tag<7.5)){
        if(tag>6.5){
            // Perspective foreshortening is handled by the road projection.
            vec2 a=abs(chart-.5);
            bool stem=chart.x<.666&&a.y<.138;
            bool pointOfArrow=chart.x>=.646&&a.y<(1.-chart.x)*1.4;
            if(!(stem||pointOfArrow)) discard;
        }
        vec3 paint=tag<2.5||tag>6.5?vec3(.753,.704,.581):
                   tag<3.5?vec3(.874,.451,.057):vec3(.05,.19,.4);
        float flakes=field2(st*8.317);
        float enamel=smoothstep(.18,.46,.52*grit+.26*flakes+.22*soil);
        color=paint*(.71+.28*soil+.14*(grit-.5))*mix(.16,1.,enamel);
        roughness=.67+.22*flakes;
    }else if(tag<5.5){
        vec2 p=abs(chart-.5);
        float outer=max(p.x,p.y);
        float slit=roadBand(fract(chart.x*14.)-.5,.268,footprint*6.);
        float rim=roadBand(outer-.445,.012,footprint);
        float opening=slit*step(outer,.397)*smoothstep(.012,.047,p.y);
        color=vec3(.088,.071,.056)*(.68+.57*soil+.39*grit);
        color*=1.-.936*opening-.68*rim;
        normal=streetBump(normal,-.004*opening-.002*rim);
        roughness=.49+.14*soil;
    }else if(tag<6.5){
        vec2 p=chart-.5;
        float radius=length(p);
        float border=roadBand(radius-.459,.013,footprint);
        float ring=roadBand(abs(radius-.353)-.051,.009,footprint);
        vec2 crossHatch=fract(vec2(p.x+p.y,p.x-p.y)*14.)-.5;
        float tread=(1.-smoothstep(.32,.422+footprint*12.,max(abs(crossHatch.x),abs(crossHatch.y))))*
                    step(radius,.295);
        float bolts=roadBand(length(abs(p)-.248),.026,footprint);
        color=vec3(.074,.064,.055)*(.83+.54*soil+.48*(grit-.5));
        color*=1.+.55*tread+.44*ring-.86*border-.77*bolts;
        normal=streetBump(normal,.0026*tread+.003*ring-.003*bolts);
        roughness=.493+.19*fleck;
    }else if(tag<8.5){
        // Ochre tactile studs just behind the granite at the crossing.
        vec2 grid=chart*vec2(27.,12.);
        float raised=roadBand(length(fract(grid)-.5),.253,footprint*5.)*close;
        float groove=roadBand(fract(chart.x*4.+.5)-.5,.008,footprint);
        color=vec3(.471,.288,.132)*(.67+.39*soil+.23*grit+.18*raised-.49*groove);
        normal=streetBump(normal,.004*raised-.002*groove);
        roughness=.819;
    }else if(tag<9.5){
        // Pale limestone radiates from the tower. Three narrow ceramic
        // inlays pick up the colours of the glass above the colonnade.
        vec2 v=st-pivot.xz;
        float d=length(v);
        float band=floor(d*2.);
        float phase=atan(v.y,v.x)*.159154943;
        float count=max(8.,floor(band*.394)*8.);
        vec2 units=vec2(phase*count+.5*mod(band,2.),d*2.);
        vec2 joint=abs(fract(units)-.5);
        float cut=roadBand(.5-max(joint.x,joint.y),.006,footprint)*close;
        float edge=roadBand(abs(d-56.)-.78,.186,footprint)+roadBand(d-42.5,.22,footprint);
        float inset=lotNoise(floor(vec2(phase*720.,d*11.)));
        vec3 tile=mix(vec3(.026,.109,.125),vec3(.142,.327,.368),inset);
        vec3 stone=mix(vec3(.31,.283,.247),vec3(.463,.407,.326),lotNoise(floor(units)));
        color=mix(stone,tile,clamp(edge,0.,1.))*(.78+.22*soil+.13*grit-.57*cut);
        normal=streetBump(normal,-.0034*cut);
        roughness=.71-.26*edge;
    }else{
        // Harbour promenade, a narrow two-way cycle strip on the inland
        // side and courses of local stone leading out to the parapet.
        vec2 delta=st-pivot.xz;
        vec2 east=vec2(.9838437,-.17902957),south=vec2(-east.y,east.x);
        float across=dot(pivot.xz-vec2(-2530.,2735.),east);
        bool end=abs(across)<1.;
        float along=dot(delta,end?east:south);
        float side=dot(delta,end?south:east)*sign(across);
        vec2 grid=vec2(along*3.4,chart.y*15.);
        grid.y+=.5*mod(floor(grid.x),2.);
        vec2 q=abs(fract(grid)-.5);
        float seam=roadBand(.5-max(q.x,q.y),.006,footprint)*close;
        vec3 granite=mix(vec3(.218,.196,.171),vec3(.416,.378,.319),lotNoise(floor(grid)));
        vec3 path=mix(vec3(.147,.053,.031),vec3(.181,.069,.044),grit);
        float lane=end?0.:roadBand(side+5.68,1.83,footprint);
        float border=end?0.:roadBand(abs(side+5.68)-1.85,.076,footprint);
        color=mix(granite*(1.-.57*seam),path,lane)*(.76+.27*soil+.22*grit);
        color=mix(color,vec3(.723,.646,.477),border);
        normal=streetBump(normal,-.003*seam*(1.-lane));
        roughness=.76+.1*lane;
    }
}
