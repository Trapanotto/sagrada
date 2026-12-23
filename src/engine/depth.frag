// Depth only. Repeats every reason the material shader has to drop a pixel.
in vec3 point;
in vec2 uv;
uniform vec3 eye;
uniform float cut;
uniform bool streetLevel;
uniform sampler2D surface;
bool lowerHole(vec3 p){
    vec2 q=abs(p.xz);
    return length(q-vec2(21.,81.8))<2.827||all(lessThan(abs(q-vec2(31.,85.)),vec2(1.345)))||
        all(lessThan(abs(p.xz-vec2(184.,-108.)),vec2(1.345)));
}
void main(){
    if(streetLevel&&uv.y< -767.&&distance(point.xz,eye.xz)<(uv.y< -769.?105.:239.))discard;
    if(point.z<0.&&point.y<.24&&lowerHole(point))discard;
    if(cut>0.&&texture(surface,uv).a<cut)discard;
}
