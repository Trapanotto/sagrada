uniform highp sampler2DShadow skylight,daylight;
uniform mat4 sunMatrix,roomMatrix;
uniform sampler2D warm,cold;
uniform vec3 eye;
// x: how far the night has come. y: strength of the sun, or later the moon.
// By day both are fixed, and the compiler drops everything that burns at night.
#ifdef NIGHT
uniform vec2 hours;
#else
const vec2 hours=vec2(0.,1.);
#endif
vec3 daystar(){
    float late=1.-smoothstep(.09,.57,toSun.y);
    vec3 day=mix(vec3(1.,.869,.672),vec3(1.,.514,.19),late)*(1.65+.83*toSun.y);
    return mix(day,vec3(1.1,1.5,2.2),step(.5,hours.x))*hours.y;
}
float interior(vec3 p){
    // Everything ends in the middle of the walls, or coloured light would leak
    // through the stone and stain the outside.
    float width=22.+7.8*smoothstep(44.9,45.1,-p.z)*(1.-smoothstep(74.9,75.1,-p.z));
    // Above the aisle vaults only the nave and the apse are still indoors.
    width=mix(width,7.,smoothstep(30.7,31.4,p.y));
    float across=1.-smoothstep(width+.42,width+.58,abs(p.x));
    if(p.z<-75.){
        // Seven flat bays close the apse.
        float a=atan(p.x,-75.-p.z);
        a-=round(a/.4487989)*.4487989;
        across=1.-smoothstep(14.55,14.71,length(vec2(p.x,p.z+75.))*cos(a));
    }
    return across*(1.-smoothstep(-.1,.1,p.z))*(1.-smoothstep(43.,57.,p.y))
      // The front of the Nativity transept and the shafts above it stand outside.
      // So does the porch of the Passion.
      *(1.-smoothstep(30.2,30.5,abs(p.x)));
}
#if DETAIL >= 3
uniform vec2 disc;
vec2 rotateSample(vec2 v){
    return mat2(disc,vec2(-disc.y,disc.x))*v;
}
#endif
float visibility(highp sampler2DShadow map,mat4 view,vec3 p,float bias){
    vec3 q=(view*vec4(p,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;
    q.z-=bias;
    vec2 dx=vec2(.78,.32)/vec2(textureSize(map,0)),dy=vec2(-dx.y,dx.x);
#if DETAIL >= 3
    // Rotate the inner and outer PCF rings independently of screen position.
    dx=rotateSample(dx);
    dy=vec2(-dx.y,dx.x);
    vec2 a=1.12*(dx+dy),b=1.12*(dx-dy);
    float rim=texture(map,q+vec3(a,0))+texture(map,q-vec3(a,0))
             +texture(map,q+vec3(b,0))+texture(map,q-vec3(b,0));
    float core=texture(map,q+vec3(dx,0))+texture(map,q-vec3(dx,0))
              +texture(map,q+vec3(dy,0))+texture(map,q-vec3(dy,0));
    return .18*core+.07*rim;
#else
    return .25*(texture(map,q+vec3(dx,0))+texture(map,q-vec3(dx,0))+texture(map,q+vec3(dy,0))+texture(map,q-vec3(dy,0)));
#endif
}
// The sun is a disc: ten metres behind an edge its shadow is a hand wide.
#if DETAIL == 0
uniform float shadowPhase;
#endif
float softVisibility(highp sampler2DShadow map,mat4 view,vec3 p,float bias,float radius,int taps){
    vec3 q=(view*vec4(p,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;
    q.z-=bias;
    float sum=0.,step_=radius/float(textureSize(map,0).x);
#if DETAIL == 0
    // A new phase each frame converges through temporal resolve. Bound the
    // number of shadow comparisons per coloured pixel on low-power GPUs.
    taps=min(taps,8);
#endif
    for(int i=0;i<taps;i++){
        float r=sqrt((float(i)+.5)/float(taps)),a=float(i)*2.3999632;
#if DETAIL == 0
        a+=shadowPhase;
#endif
        vec2 offset=vec2(cos(a),sin(a))*r*step_;
#if DETAIL >= 3
        offset=rotateSample(offset);
#endif
        sum+=texture(map,q+vec3(offset,0.));
    }
    return sum/float(taps);
}
vec3 pane(vec2 st,float wall,float lod){
    return wall<0.?textureLod(warm,st,lod).rgb:textureLod(cold,st,lod).rgb;
}
vec3 projection(vec3 point){
    vec2 hit=windowHit(point);
    float mask=opening(hit);
    if(mask>0.)return mask*mix(pane(paneUV(hit),toSun.x,2.65),vec3(1.,.86,.66),.15);
    vec4 arch=endPane(point);
    if(arch.z>0.)return arch.z*mix(pane(arch.xy,arch.w,2.75),vec3(1.,.9,.71),.19);
    return vec3(0.);
}


#if DETAIL >= 3
// Project the finite solar disc onto a side window. At grazing angles the
// footprint stretches along the ray. The far end windows use projection().
vec3 transmitted(vec3 p){
    if(abs(toSun.x)<.02)return projection(p);
    vec2 hit=windowHit(p);
    float distanceToGlass=(22.5-sign(toSun.x)*p.x)/abs(toSun.x);
    if(distanceToGlass<0.||hit.x< -45.5||hit.x>.5||hit.y<3.||hit.y>28.)return projection(p);
    vec2 along=toSun.zy/max(.0001,length(toSun.zy));
    vec2 across=vec2(-along.y,along.x);
    float radius=.00465*distanceToGlass;
    vec3 sum=vec3(0.);
    for(int i=0;i<4;i++){
        float angle=float(i)*2.3999632;
        vec2 ray=rotateSample(vec2(cos(angle),sin(angle)))*sqrt((float(i)+.5)*.25);
        vec2 span=radius*(across*ray.x+along*ray.y/abs(toSun.x));
        for(int j=0;j<2;j++){
            vec2 h=hit+(j==0?span:-span);
            float mask=opening(h);
            if(mask>0.)sum+=mask*mix(pane(paneUV(h),toSun.x,1.45),vec3(1.,.86,.66),.15);
        }
    }
    return sum*.125;
}
#endif
