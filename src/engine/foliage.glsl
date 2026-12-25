// Secondary ribs curve outward from the nearest primary. The two lower
// lobes have shorter, tighter fans. Keep the vessels in blade coordinates
// when a leaf curls, and prefilter them before the silhouette reaches a pixel.
float veinLine(float dist,float width,float footprint){
    return (1.-smoothstep(max(0.,width*.39-footprint*.42),width+footprint*.49,dist))*
           min(1.,1.55*width/max(footprint,.00001));
}
void bladeSurface(vec2 coords, inout vec3 albedoLeaf,inout vec3 normalLeaf,inout float r,inout float translucency){
    float group=floor((coords.x+1.5)/3.);
    vec2 q=vec2(coords.x-3.*group,coords.y);
    float x=abs(q.x),v=clamp(q.y,0.,1.);
    float aa=clamp(length(fwidth(q)),.0008,.52);
    // On the card of a distant tree every leaf is far below a pixel.
    if(card.z>0.)aa=.52;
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
        vec2 p=vec2(x/1.93,q.y);
        bool underside=dot(N0,normalLeaf)<0.;
        float pixel=card.z>0.?.2:max(.00017,length(fwidth(p))*.67);
        float speck=field2(point.xz*2.57+point.y*.581);
        float age=clamp(seed*.28+.72*speck,0.,1.);
        vec2 a=vec2(.444,.745),b=vec2(.513,.32);
        vec2 primary=vec2(0.,1.);
        vec2 pa=p-a*clamp(dot(a,p)/dot(a,a),0.,1.);
        vec2 pb=p-b*clamp(dot(b,p)/dot(b,b),0.,1.);
        float dist2=p.x*p.x;
        if(dot(pa,pa)<dist2){dist2=dot(pa,pa);primary=a;}
        if(dot(pb,pb)<dist2){dist2=dot(pb,pb);primary=b;}
        float l=length(primary);
        vec2 axis=primary/l;
        float run=dot(p,axis);
        float offset=dot(p,vec2(axis.y,-axis.x));
        float ortho=abs(offset);
        float spine=sqrt(dist2);
        float bend=.016*sin(run*8.37+age*4.)*run*(1.-run/l);
        float taper=1.-smoothstep(0.,l,run);
        float width=(.0014+.0088*taper)*l;
        float rib=veinLine(abs(offset+bend),width,pixel)*(1.-smoothstep(l,l+.005,run));
        float fan=run-ortho*(.429+ortho*.874+.137*age)-.094*ortho*taper
                    +.012*(stain-.5)+.003*(wax-.5);
        float lane=fan*(9.4+seed*1.26)/l+.19*sin(fan*9.+seed*2.)+.17*sign(offset);
        float sideGap=abs(fract(lane)-.5)*l*.096;
        float fade=1.-smoothstep(.053,.171,spine);
        float forks=veinLine(sideGap,.0012+.00235*fade,1.37*pixel)*fade;
        float web=ortho*42.8+sideGap*17.7+wax*.221+stain*.524;
        float lace=veinLine(abs(fract(web)-.5)/42.8,.00087,1.33*pixel);
        lace*=1.-smoothstep(.017,.047,sideGap);
        float veins=max(rib,max(forks*.65,lace*.268))*crisp;
        vec2 dryCell=vec2(p.x*sign(q.x),p.y)*vec2(69.,72.)+seed*12.;
        float cells=field2(dryCell+2.2*stain);
        float freckles=smoothstep(.73,.884,cells*.69+wax*.31+.042*(age-.5));
        float edge=smoothstep(.084,.16,spine+.035*(stain-.53));
        float drySpot=freckles*(.21+.79*edge)*smoothstep(.21,.83,age)*(1.-smoothstep(.004,.018,pixel));
        // Green in reflected light, paler beneath. Veins are thicker and
        // transmit less light than the intervening sheets of tissue.
        ground*=mix(vec3(.669,.862,.937),vec3(1.083,1.204,1.039),stain);
        ground*=vec3(1.045,.968,1.16)*(.963+.224*(wax-.48)+.195*crisp*(cells-.5));
        ground*=1.-.061*edge+.078*crisp*cos(offset*80.+3.7*stain);
        if(underside) ground=ground*vec3(1.091,1.071,1.093)+vec3(.004,.009,.005);
        ground=mix(ground,ground*vec3(1.31,1.11,1.08)+vec3(.057,.063,.012),veins);
        ground=mix(ground,vec3(.148,.079,.019),drySpot);
        translucency=clamp(1.15-.318*stain-.343*veins-.537*drySpot+.133*(wax-.4),.21,1.23);
        float height=crisp*((underside?.00052:-.000168)*(rib+.38*forks+.093*lace)+
                     .000041*cells+.000139*stain+.000069*wax);
        vec3 slope=cross(dFdy(point),normalLeaf)*dFdx(height)+cross(normalLeaf,dFdx(point))*dFdy(height);
        float det=dot(dFdx(point),cross(dFdy(point),normalLeaf));
        vec3 grad=sign(det)*slope/max(abs(det),.0000000003);
        normalLeaf=normalize(normalLeaf-grad/(1.+length(grad)*1.12));
        r=(underside?.635:.524)+.145*wax-.051*veins;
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
    if(group<5.5)normalLeaf=normalize(normalLeaf+vec3(fibre,stain-.5,side-.5)*.057*crisp);
}
