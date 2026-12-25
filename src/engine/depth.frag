// Depth only. Repeats every reason the material shader has to drop a pixel.
in vec3 point;
in vec2 uv;
uniform vec3 eye;
uniform float cut;
uniform bool streetLevel,rides;
uniform sampler2D surface;
in vec3 card;
#ifdef MOVES
// Where the object itself has moved since the last frame, in picture widths.
layout(location=0) out vec2 motion;
in vec2 drift;
uniform bool water;
#endif
bool lowerHole(vec3 p){
    vec2 q=abs(p.xz);
    return length(q-vec2(21.,81.8))<2.827||all(lessThan(abs(q-vec2(31.,85.)),vec2(1.345)))||
        all(lessThan(abs(p.xz-vec2(184.,-108.)),vec2(1.345)));
}
void main(){
    if(streetLevel&&uv.y< -767.&&distance(point.xz,eye.xz)<(uv.y< -769.?105.:239.))discard;
    // The lower lift rides in its own hole.
    if(!rides&&point.z<0.&&point.y<.24&&lowerHole(point))discard;
    if(card.z>0.&&texture(surface,card.xy).a<.45)discard;
    if(cut>0.&&texture(surface,uv).a<cut)discard;
#ifdef MOVES
    motion=water?vec2(1.e-6):drift;
#endif
}
