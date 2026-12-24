// Street lamps too far away to be drawn as objects: one point of light each.
layout(location=0) in vec3 lamp;
uniform mat4 vp;
uniform vec3 eye;
uniform float scale,night;
out vec3 glow;
void main(){
    float d=length(lamp-eye);
    gl_Position=vp*vec4(lamp,1.);
    float size=scale*.75/max(d,1.);
    gl_PointSize=clamp(size,2.2,8.);
    // Not every lamp has the same age. Smoke and dust swallow the farthest.
    float age=fract(sin(dot(lamp.xz,vec2(12.9898,78.233)))*43758.5453);
    float seen=smoothstep(110.,190.,d)*exp(-d/5200.);
    glow=mix(vec3(1.,.55,.2),vec3(1.,.74,.44),age)*(9.+9.*age)*seen*night*mix(.45,1.,smoothstep(.6,2.4,size));
}
