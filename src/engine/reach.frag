uniform vec2 sceneSize;
// The longest movement within each tile, for the motion blur.
in vec2 st;
out vec4 result;
uniform sampler2D depth,drift;
uniform mat4 reproject;
uniform float shutter,aspect,limit;
vec2 travel(vec2 uv){
    ivec2 coord=ivec2(clamp(uv*sceneSize,vec2(0.),sceneSize-1.));
    vec4 q=reproject*vec4(uv*2.-1.,texelFetch(depth,coord,0).r*2.-1.,1.);
    if(q.w<=0.)return vec2(0.);
    return (q.xy/q.w*.5+.5-uv+texelFetch(drift,coord,0).xy)*shutter;
}
void main(){
    vec2 size=vec2(dFdx(st.x),dFdy(st.y)),best=vec2(0.);
    float most=0.;
    for(int y=0;y<5;y++)for(int x=0;x<5;x++){
        vec2 v=travel(st+(vec2(x,y)-2.)*.2*size);
        float l=length(v*vec2(aspect,1.));
        if(l>most){most=l;best=v;}
    }
    result=vec4(best*min(1.,limit/max(most,1.e-6)),0.,1.);
}
