// Local light sources for the chapels, exhibition and platforms.
vec3 cryptLight(vec3 n,vec3 v,vec3 delta,vec3 watts,float shine){
    float d=dot(delta,delta);
    vec3 l=delta*inversesqrt(.0001+d);
    float ndl=max(dot(n,l),0.);
    return watts*(.11+ndl+.28*pow(max(dot(n,normalize(l+v)),0.),shine))/(1.+d);
}
bool lowerHole(vec3 p) {
    vec2 q=abs(p.xz);
    bool spiral=length(q-vec2(21.,81.8))<2.827;
    bool lift=all(lessThan(abs(q-vec2(31.,85.)),vec2(1.345))) ||
        all(lessThan(abs(p.xz-vec2(184.,-108.)),vec2(1.345)));
    return spiral||lift;
}
vec3 belowSurface(vec3 n,vec3 view){
    float k=rough;
    vec3 p=point;
    if(k==8. && lowerHole(p))discard;
    if(abs(p.y+10.1)<.13&&abs(abs(p.x)-37.)<1.634&&p.z< -71.&&p.z> -87.&&k==6.)discard;
    vec2 chart=abs(n.y)>.63?p.xz:vec2(dot(p.xz,vec2(n.z,-n.x)),p.y);
    vec3 c=base;
    float noise=field2(chart*3.1);
    float grain=field2(chart*38.7);
    float pores=field2(chart*112.);
    float patina=field2(chart*.751+.116*noise);
    float a=atan(p.x,p.z+79.);
    float r=length(p.xz-vec2(0.,-79.));
    bool metro=p.y< -11.;
    bool crypt=abs(p.x)<20. && p.z< -65.&&!metro;
    if(k==7.) return texture(surface,uv).rgb*(metro?vec3(1.02,1.03,1.05):vec3(.97,.94,.88));
    if(k==10.) return texture(surface,uv).rgb*(metro?1.38:1.22);
    if(k==4.) return c*4.5;
    if(k==5.){
        vec2 q=vec2(abs(uv.x-.5)*2.,uv.y);
        if(q.y>1.-.267*(1.-sqrt(max(.0,1.-q.x*q.x))))discard;
        vec2 t=vec2(uv.x*9.,uv.y*21.);
        vec2 rose=vec2(uv.x-.5,(uv.y-.723)*2.5);
        if(length(rose)<.419)t=vec2(atan(rose.x,rose.y)*1.91,length(rose)*11.);
        else t=mat2(.707,-.707,.707,.707)*t;
        vec2 edge=abs(fract(t)-.5);
        float tint=lotNoise(floor(t)+floor(pivot.xz));
        vec3 pane=tint<.24?vec3(.82,.044,.012):tint<.42?vec3(.018,.293,.38):tint<.69?vec3(.034,.16,.82):vec3(1.,.52,.105);
        pane=mix(pane,vec3(.98,.82,.546),.47*smoothstep(.81,.97,tint));
        float lead=1.-smoothstep(.413,.497,max(edge.x,edge.y));
        return pane*(1.41+grain*.62+patina)*(.04+.96*lead);
    }
    bool canal=metro && p.x< -48. && p.z> -104.;
    bool tunnel=metro && !canal && ((p.x>46. && p.x<140.) || p.x< -47.1 || p.x>189.1);
    bool modernMetro=metro && !canal;
    bool museum=abs(p.x)<20. && p.z> -65. && !metro;
    bool garage=p.x< -20. && p.z> -65. && !metro;
    bool techRoom=p.x< -20. && p.z<= -65. && !metro;
    if(k==1.)c*=.54+.86*field2(chart*vec2(3.7,62.)+.36*noise);
    if(k==2.)c*=.79+.44*patina;
    if(k==0.||k==3.||k==6.){
       vec2 t=chart*(k==3.?vec2(20.):modernMetro?(k==6.?vec2(2.2):tunnel?vec2(.67,1.35):vec2(2.4,4.8)):k==6.?vec2(1.73):vec2(2.62));
       if(k==0.&&!modernMetro)t.x=t.x*.545+mod(floor(t.y),2.)*.5;
       vec2 e=abs(fract(t)-.5);
       float fade=1.-smoothstep(.12,.67,length(fwidth(t)));
       float grout=smoothstep(k==3.?.42:modernMetro&&k==0.&&!tunnel?.455:.471,.492,max(e.x,e.y))*fade;
       if(k==3.){
          float border=abs(fract(r*.158+.61)-.5);
          float vines=abs(fract(r*.158+.61+.027*sin(a*36.))-.5);
          if(border<.054)c=mix(vec3(.05,.09,.074),vec3(.321,.077,.03),step(.49,fract(a*12.73)));
          if(abs(vines-.027)<.007)c=vec3(.81,.561,.226);
          if(abs(border-.067)<.007||abs(border-.081)<.004)c=vec3(.1,.047,.021);
          vec2 flower=vec2(sin(a*12.)*r*.078,r-5.8);
          if(length(flower)<.18)c=vec3(.21,.095,.032);
       }
       float var=modernMetro&&k==0.&&!tunnel?.07:.19;
       float seam=modernMetro&&k==6.?.22:.37;
       c*=.92+var*lotNoise(floor(t))-seam*grout;
       if(modernMetro&&k==6.&&n.y>.7)c*=0.94+0.12*pores;
    }
    c*=modernMetro?.78+.14*noise+.08*grain+.08*patina+.05*pores:.56+.32*noise+.236*grain+.21*patina+.16*pores;
    vec3 normal=normalize(n+(modernMetro?.024:.088)*vec3(grain-.5,pores-.5,noise-.5));
    float shine=k==11.?96.:k==2.?(modernMetro?64.:56.):modernMetro?(k==6.?34.:k==0.&&!tunnel?28.:14.):museum?(k==6.?26.:16.):12.;
    vec3 light=(modernMetro?(tunnel?vec3(.14,.16,.19):vec3(.26,.28,.31)):garage?vec3(.20,.21,.22):techRoom?vec3(.19,.20,.21):museum?vec3(.22,.20,.18):crypt?vec3(.19,.165,.145):vec3(.18,.16,.14))+n.y*.048;
    if(crypt){
       light+=cryptLight(normal,view,vec3(0.,-4.6,-71.)-p,vec3(19.,13.,6.),shine);
       light+=cryptLight(normal,view,vec3(0.,-5.,-84.)-p,vec3(7.,5.5,4.),shine);
       for(int i=0;i<7;i++){
          float angle=float(i-3)*.44879895;
          vec2 ray=vec2(sin(angle),-cos(angle));
          vec3 source=vec3(15.55*ray.x,-5.32,-79.+15.55*ray.y);
          light+=cryptLight(normal,view,source-p,vec3(6.45,4.6,2.55),shine);
          light+=cryptLight(normal,view,source+vec3(ray.x*3.,-.21,ray.y*3.)-p,vec3(2.19,4.,8.1),shine);
       }
       if(n.y>.6&&k==3.) {
          float window=pow(max(0.,cos(a*14.)),3.);
          float caustic=smoothstep(.29,.8,field2(p.xz*1.61)+.18*noise);
          vec3 glass=mix(vec3(.21,.35,1.),vec3(1.,.17,.04),smoothstep(.35,.73,field2(p.xz*.89)));
          light+=glass*caustic*1.72*window*smoothstep(6.,15.,r);
       }
       if(p.z> -75.)light+=cryptLight(normal,view,vec3(round(p.x/5.)*5.,-6.04,-67.91)-p,vec3(5.7,3.82,1.99),shine);
       light*=.7+.3*smoothstep(.1,1.29,abs(r-10.85)+.71*abs(sin((a+1.57)*7.)));
    }else if(modernMetro){
       vec3 lum=tunnel?vec3(.65,.78,.88):vec3(.88,.94,1.);
       float stepX=tunnel?12.:6.;
       float lx=round(p.x/stepX)*stepX;
       light+=cryptLight(normal,view,vec3(lx,-13.35,-110.5)-p,lum*(tunnel?9.2:10.5),shine);
       if(!tunnel)light+=cryptLight(normal,view,vec3(lx,-13.5,-116.2)-p,lum*7.8,shine);
       light+=cryptLight(normal,view,vec3(0.,1.,.3),lum*.45,shine);
    }else if(museum){
       vec3 spot=vec3(round(p.x/12.)*12.,-5.18,round(p.z/6.)*6.);
       vec3 lum=vec3(1.,.93,.82);
       light+=cryptLight(normal,view,spot-p,lum*9.2,shine);
       light+=cryptLight(normal,view,vec3(.3,1.,.5),lum*.55,shine);
    }else if(garage){
       vec3 lamp=vec3(round(p.x/6.)*6.,-5.22,round(p.z/6.)*6.);
       vec3 lum=vec3(.88,.93,.98);
       light+=cryptLight(normal,view,lamp-p,lum*8.6,shine);
       light+=cryptLight(normal,view,vec3(.2,1.,.4),lum*.48,shine);
    }else if(techRoom){
       vec3 lamp=vec3(round(p.x/6.)*6.,-5.24,round(p.z/6.)*6.);
       vec3 lum=vec3(.92,.95,.96);
       light+=cryptLight(normal,view,lamp-p,lum*8.8,shine);
       light+=cryptLight(normal,view,vec3(-.3,1.,.4),lum*.48,shine);
    }else{
       vec3 lum=metro?vec3(.73,.906,1.):vec3(1.,.82,.563);
       vec3 lamp=vec3(round(p.x/7.)*7.,metro?-13.69:-5.48,round(p.z/7.)*7.);
       if(canal)lum=vec3(.451,.82,.719);
       light+=cryptLight(normal,view,lamp-p,lum*7.21,shine);
       light+=cryptLight(normal,view,vec3(1.1,.81,1.65),lum*.57,shine);
    }
    if((k==3.||k==6.)&&n.y>.92){
       vec2 st=metro?(p.xz+vec2(62.,121.))/vec2(256.,96.):(p.xz+vec2(44.,101.))/vec2(88.,76.);
       light*=(modernMetro?.45+.55*texture(surface,st).r:.15+.85*texture(surface,st).r);
    }
    if(canal && abs(n.y)<.6)c*=mix(.54,1.,smoothstep(-18.2,-16.6,p.y));
    if(abs(n.y)<.56)light*=.51+.49*smoothstep(.04,1.35,p.y+(metro?18.:10.));
    if(p.y> -4.)light+=vec3(.821,.793,.691)*smoothstep(-4.,1.,p.y);
    if(k==9.){
       float r1=field2(p.xz*2.8+vec2(0.,clock*.18));
       float r2=field2(p.xz*7.4-vec2(clock*.12,clock*.24));
       float spec=pow(max(0.,r1*r2),3.)*1.65;
       float lampGlow=smoothstep(.92,.0,abs(fract((p.z+2.)/4.)-.5));
       vec3 water=vec3(.022,.118,.105)*(.58+.7*noise)+vec3(.18,.44,.40)*spec*lampGlow;
       return mix(water,vec3(.03,.05,.045),1.-exp(-length(eye-p)*.012));
    }
    float fresnel=pow(1.-max(0.,dot(view,n)),3.);
    if(k==2.)c+=(modernMetro?.18*vec3(.78,.88,1.):.18*vec3(1.,.82,.56))*fresnel;
    vec3 col=c*light;
    if(k==11.)col=mix(col,vec3(.22,.29,.36),fresnel*.65);
    float fog=1.-exp(-length(eye-p)*(modernMetro?.0052:.008));
    vec3 fogCol=modernMetro?vec3(.045,.058,.072):vec3(.122,.094,.066);
    return mix(col,fogCol,fog);
}
