uniform highp sampler2DShadow skylight,daylight;
uniform mat4 sunMatrix,roomMatrix;
uniform sampler2D warm,cold;
uniform vec3 eye;
float interior(vec3 p){
    float width=22.+7.8*smoothstep(43.,47.,-p.z)*(1.-smoothstep(73.,77.,-p.z));
    // Above the aisle vaults only the nave and the apse are still indoors.
    width=mix(width,p.z<-73.?15.2:7.3,smoothstep(30.7,31.4,p.y));
    return (1.-smoothstep(width-1.,width+1.5,abs(p.x)))*smoothstep(-91.,-89.,p.z)*(1.-smoothstep(-.5,.5,p.z))*(1.-smoothstep(43.,57.,p.y))
      // The front of the Nativity transept and the shafts above it stand outside.
      *(1.-smoothstep(30.2,30.5,p.x));
}
float visibility(highp sampler2DShadow map,mat4 view,vec3 p,float bias){
    vec3 q=(view*vec4(p,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;
    q.z-=bias;
    vec2 dx=vec2(.78,.32)/vec2(textureSize(map,0)),dy=vec2(-dx.y,dx.x);
    return .25*(texture(map,q+vec3(dx,0))+texture(map,q-vec3(dx,0))+texture(map,q+vec3(dy,0))+texture(map,q-vec3(dy,0)));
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
