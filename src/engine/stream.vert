layout(location=0) in vec3 point;
layout(location=1) in vec3 paint;
uniform vec3 eye;
uniform vec4 turn;
uniform vec2 lens;
out vec3 world, color;
out float range;
void main(){
  world=point*.01;
  vec3 p=world-eye;
  float d=dot(p.xz,turn.xy);
  float depth=d*turn.w+p.y*turn.z;
  gl_Position=vec4(dot(p.xz,vec2(-turn.y,turn.x))*lens.x,
    (p.y*turn.w-d*turn.z)*lens.y,depth*1.000164-.180015,depth);
  color=paint;
  range=length(p);
}
