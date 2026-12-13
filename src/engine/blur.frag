in vec2 st;
out vec4 result;
uniform sampler2D frame;
uniform vec2 axis;
uniform float threshold;
vec3 source(vec2 uv){
    vec3 c=texture(frame,uv).rgb;
    float peak=max(c.r,max(c.g,c.b));
    return min(vec3(12.),c*(1.-min(1.,threshold/max(peak,.001))));
}
void main(){
    vec3 c=source(st)*.227027;
    vec2 v=1.384615*axis,w=3.230769*axis;
    c+=.316216*(source(st-v)+source(st+v));
    c+=.07027*(source(st-w)+source(st+w));
    result=vec4(c,1.);
}
