in vec3 point;
in vec2 uv;
uniform bool throughGlass;
uniform vec2 nearStreet;
uniform float cut;
uniform sampler2D surface;
void main(){
    if(uv.y < -767. && distance(point.xz,nearStreet)<(uv.y < -769. ? 105. : 239.))discard;
    if(throughGlass&&(point.z< -75.01 || point.z>0. || point.y>29. || abs(point.x)>(point.z< -45.1 ? 29.91 : 22.63)))discard;
    if(cut>0.&&texture(surface,uv).a<cut)discard;
}
