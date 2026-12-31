// From light to picture: shadows of the small, haze in the beams, bloom,
// exposure and the response of film.
in vec2 st;
out vec4 result;
uniform sampler2D frame,depth,air,glow,shade;
uniform vec2 pixel,airSize,glowSize;
vec2 region(vec2 uv,vec2 size,ivec2 capacity){
    return clamp(uv*size,vec2(.5),size-.5)/vec2(capacity);
}
vec3 hazeAt(vec2 uv){
    return texture(air,region(uv,airSize,textureSize(air,0))).rgb;
}
uniform float exposure,look,nearClip,farClip;
uniform bool shafts;
float metres(ivec2 p){
    return nearClip/(1.-texelFetch(depth,p,0).r*(1.-nearClip/farClip));
}
#if DETAIL == 0
uniform vec2 shadeSize;
// The centre of each low-resolution texel was evaluated at the nearest
// scene pixel. Reject neighbours across depth breaks (columns and railings).
vec4 reconstruct(float z,ivec2 top){
    vec2 at=st*shadeSize-.5;
    vec2 f=fract(at);
    vec2 sum=vec2(0.);
    float total=0.;
    for(int i=0;i<4;i++){
        vec2 side=vec2(i&1,i>>1);
        ivec2 q=ivec2(clamp(floor(at)+side,vec2(0.),shadeSize-1.));
        ivec2 source=min(ivec2((vec2(q)+.5)/shadeSize/pixel),top);
        vec2 weight=mix(1.-f,f,side);
        float w=weight.x*weight.y*max(0.,1.-abs(metres(source)-z)/(.025*z+.008));
        sum+=w*texelFetch(shade,q,0).rg;
        total+=w;
    }
    return total>.001?vec4(sum/total,0.,1.):vec4(1.);
}
#endif
vec4 shadows(){
    // Average the noise with neighbours on the same surface.
    ivec2 p=ivec2(floor(st/pixel)),top=ivec2(round(1./pixel))-1;
    p=clamp(p,ivec2(0),top);
    float z=metres(p),total=1.;
#if DETAIL == 0
    if(shadeSize.x<float(top.x+1)||shadeSize.y<float(top.y+1))return reconstruct(z,top);
#endif
    vec4 sum=texelFetch(shade,p,0);
    for(int i=0;i<8;i++){
        ivec2 o=i<4?ivec2((i&1)*2-1,(i>>1)*2-1):(i<6?ivec2((i-4)*2-1,0):ivec2(0,(i-6)*2-1));
        ivec2 q=clamp(p+o,ivec2(0),top);
        float w=max(0.,1.-abs(metres(q)-z)/(.012*z+.004));
        sum+=w*texelFetch(shade,q,0);
        total+=w;
    }
    return sum/total;
}
// AgX by Troy Sobotka, polynomial fit by Benjamin Wrensch. Bright colours
// turn paler as on film instead of tipping over into another hue.
vec3 film(vec3 c){
    c=mat3(.842479062,.0423282423,.0423756950,.0784335995,.878468636,.0784336000,.0792237451,.0791661275,.879142974)*c;
    c=clamp((log2(max(c,vec3(1.e-10)))+12.47393)/16.5,0.,1.);
    vec3 a=c*c,b=a*a;
    c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
    // The look: deeper shadows and fuller colour than the neutral curve.
    c=pow(max(c,vec3(0.)),vec3(look));
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=max(l+1.38*(c-l),vec3(0.));
    c=mat3(1.19687901,-.0528968517,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.0990297440,-.0989611768,1.15107367)*c;
    // Already encoded for the display.
    return clamp(c,0.,1.);
}
void main(){
    vec4 lit=texelFetch(frame,ivec2(gl_FragCoord.xy),0);
    // One undefined pixel would otherwise spread through glow and history.
    vec3 c=min(max(lit.rgb,vec3(0.)),vec3(200.));
    float share=clamp(lit.a,0.,1.);
    if(lit.a>=0.){
        vec4 s=shadows();
        // Light that enters a crevice bounces and leaves it brighter than
        // the open angle alone suggests (Jimenez), here for pale stone.
#if DETAIL >= 3
        vec3 a=s.rgb;
        float direct=s.a;
#else
        vec3 a=s.rrr;
        float direct=s.g;
#endif
        vec3 bounced=max(a,((a*1.02-.79)*a+.77)*a);
        c*=mix(mix(a,bounced,.6),vec3(direct),share);
    }
    if(shafts){
        // The beams are sampled with a dither. Four soft taps cover its pattern.
        vec2 o=.9/airSize;
        c+=.25*(hazeAt(st+o).rgb+hazeAt(st-o).rgb+hazeAt(st+vec2(o.x,-o.y)).rgb+hazeAt(st+vec2(-o.x,o.y)).rgb);
    }
    c=mix(c,texture(glow,region(st,glowSize,textureSize(glow,0))).rgb,.038);
    vec2 lens=st*2.-1.;
    float vignette=1.-.15*dot(lens,lens);
    result=vec4(film(c*exposure*vignette),1.);
}
