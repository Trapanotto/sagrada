// Bloom, on the way down: average thirteen taps into half the size.
in vec2 st;
out vec4 result;
uniform sampler2D frame;
uniform vec2 pixel;
vec4 readFrame(vec2 uv){
    vec2 size=round(1./pixel);
    return texture(frame,clamp(uv*size,vec2(.5),size-.5)/vec2(textureSize(frame,0)));
}
uniform bool first;
vec3 tap(float x,float y){
    return clamp(readFrame(st+pixel*vec2(x,y)).rgb,vec3(0.),vec3(48.));
}
vec4 calm(vec3 a,vec3 b,vec3 c,vec3 d){
    vec3 m=.25*(a+b+c+d);
    // A single glint must not flicker through every level.
    float w=first?1./(1.+max(m.r,max(m.g,m.b))):1.;
    return vec4(m*w,w);
}
void main(){
    vec3 a=tap(-2.,2.),b=tap(0.,2.),c=tap(2.,2.),d=tap(-2.,0.),e=tap(0.,0.),f=tap(2.,0.),
        g=tap(-2.,-2.),h=tap(0.,-2.),i=tap(2.,-2.);
    vec4 sum=.5*calm(tap(-1.,1.),tap(1.,1.),tap(-1.,-1.),tap(1.,-1.));
    sum+=.125*(calm(a,b,d,e)+calm(b,c,e,f)+calm(d,e,g,h)+calm(e,f,h,i));
    result=vec4(sum.rgb/sum.a,1.);
}
