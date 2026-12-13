in vec3 glow;
out vec4 particle;
void main(){
    float r=length(gl_PointCoord-.5);
    particle=vec4(glow*(1.-smoothstep(.04,.50,r)),0.);
}
