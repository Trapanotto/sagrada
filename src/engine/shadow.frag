in vec3 point;
in vec2 uv;
uniform bool throughGlass;
uniform float cut;
uniform sampler2D surface;
void main(){
    if(throughGlass&&(point.z< -75.01 || point.z>0. || point.y>29. || abs(point.x)>(point.z< -45.1 ? 29.91 : 22.63)))discard;
    if(cut>0.&&texture(surface,uv).a<cut)discard;
}
