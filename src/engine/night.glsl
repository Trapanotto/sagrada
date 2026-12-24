#ifdef NIGHT
// Artificial light. Lanterns: the nearest ones to the viewer, w is their strength.
uniform vec4 lamps[LAMPS];
uniform int lampCount;
const vec3 sodium=vec3(1.,.6,.27);
// `through` lets a share pass from behind, as with leaves.
vec3 lanternLight(vec3 p,vec3 n,float through){
    float sum=0.;
    for(int i=0;i<lampCount;i++){
        vec3 l=lamps[i].xyz-p;
        float d=dot(l,l);
        if(d>784.)continue;
        float fade=1.-d/784.,c=dot(n,l)*inversesqrt(d);
        sum+=lamps[i].w*fade*fade*max(c,-c*through)/(d+.5);
    }
    return sum*sodium;
}
// Floodlights of the basilica: on masts around it, on the roofs below the high
// towers and under the cross. w is the light on a wall close by.
const vec4 floods[14]=vec4[14](
    vec4(74.,5.,-22.,1.7),vec4(66.,4.,-92.,.5),vec4(-70.,5.,-24.,1.5),vec4(-62.,4.,-90.,.42),
    vec4(54.,6.,-12.,.62),vec4(-54.,6.,-12.,.62),vec4(24.,7.,40.,.75),vec4(-24.,7.,40.,.75),
    vec4(36.,7.,-128.,.85),vec4(-36.,7.,-128.,.85),
    vec4(17.,50.,-38.,1.5),vec4(-17.,50.,-84.,1.5),vec4(9.,143.,-51.,.7),vec4(-9.,143.,-69.,.7));
vec3 floodlight(vec3 p,vec3 n){
    float near=(1.-smoothstep(44.,56.,abs(p.x)))*smoothstep(-112.,-100.,p.z)*(1.-smoothstep(14.,24.,p.z));
    if(near<=0.)return vec3(0.);
    vec3 sum=vec3(0.);
    for(int i=0;i<14;i++){
        vec3 l=floods[i].xyz-p;
        float d=dot(l,l),c=dot(n,l)*inversesqrt(d);
        // Lamps on a roof shine upwards only, those at the cross reach nothing else.
        float beam=floods[i].y>40.?smoothstep(-6.,4.,-l.y):1.;
        // Warm below, a little paler where the high towers are.
        vec3 hue=mix(vec3(1.,.69,.4),vec3(1.,.82,.6),smoothstep(20.,110.,p.y));
        // Strong at the foot of a wall and fading upwards.
        sum+=2.05*hue*floods[i].w*beam*max(c,0.)/(1.+d/460.);
    }
    return sum*near;
}
// Far streets are too many to light one by one. Together they glow.
// The road below the lamps gets more of it than the fronts beside them.
vec3 streetGlow(float height,float d,float up){
    return sodium*mix(.42+.5*up,.85+.75*up*smoothstep(160.,600.,d),smoothstep(50.,260.,d))*exp(-max(height,0.)/7.)*smoothstep(-9.,-1.,height);
}
#else
vec3 lanternLight(vec3 p,vec3 n,float through){return vec3(0.);}
vec3 floodlight(vec3 p,vec3 n){return vec3(0.);}
vec3 streetGlow(float height,float d,float up){return vec3(0.);}
#endif
