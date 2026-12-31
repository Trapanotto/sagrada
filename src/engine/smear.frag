uniform vec2 sceneSize;
// Motion blur of a short exposure, half a frame of film at 60 pictures per
// second. Near things smear over far ones, never the other way round.
in vec2 st;
out vec4 result;
uniform sampler2D frame,depth,drift,tiles;
uniform mat4 reproject;
uniform float shutter,aspect,limit,nearClip,farClip,turn;
uniform vec2 screenSize;
vec3 movement(vec2 uv){
    ivec2 coord=ivec2(clamp(uv*sceneSize,vec2(0.),sceneSize-1.));
    float d=texelFetch(depth,coord,0).r;
    vec4 q=reproject*vec4(uv*2.-1.,d*2.-1.,1.);
    vec2 v=q.w>0.?(q.xy/q.w*.5+.5-uv+texelFetch(drift,coord,0).xy)*shutter:vec2(0.);
    return vec3(v*min(1.,limit/max(length(v*vec2(aspect,1.)),1.e-6)),nearClip/(1.-d*(1.-nearClip/farClip)));
}
void main(){
    vec3 here=textureLod(frame,st,0.).rgb;
    result=vec4(here,1.);
    vec2 tile=1./vec2(textureSize(tiles,0)),v=vec2(0.);
    float most=0.;
    float noise=fract(52.982919*fract(dot(gl_FragCoord.xy+5.588238*mod(turn,64.),vec2(.06711056,.00583715))));
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 t=textureLod(tiles,st+(vec2(x,y)+.35*(noise-.5))*tile,0.).xy;
        float l=length(t*screenSize);
        if(l>most){most=l;v=t;}
    }
    if(most<.75)return;
    vec3 own=movement(st);
    vec3 sum=here*here;
    float total=1.;
    const int count=10;
    for(int i=0;i<count;i++){
        float f=(float(i)+noise)/float(count)-.5;
        vec2 uv=st+v*f;
        if(any(greaterThan(abs(uv-.5),vec2(.5))))continue;
        vec3 there=movement(uv);
        float gap=abs(f)*most;
        float front=clamp(1.+(own.z-there.z)/(.04*min(own.z,there.z)+.01),0.,1.);
        float behind=clamp(1.+(there.z-own.z)/(.04*min(own.z,there.z)+.01),0.,1.);
        float w=front*clamp(1.5-gap/max(.5*length(there.xy*screenSize),.5),0.,1.)+
                behind*clamp(1.5-gap/max(.5*length(own.xy*screenSize),.5),0.,1.);
        w=min(w,1.);
        vec3 c=textureLod(frame,uv,0.).rgb;
        sum+=c*c*w;
        total+=w;
    }
    result=vec4(sqrt(sum/total),1.);
}
