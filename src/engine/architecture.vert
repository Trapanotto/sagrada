layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 tex;
layout(location=3) in vec3 pigment;
layout(location=4) in mat4 model;
uniform mat4 vp;
out vec3 point,N0,albedo;
out vec2 uv;
flat out vec3 pivot;
void main(){
    vec4 world=model*vec4(position,1.);
    mat3 basis=mat3(model);
    vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    N0=normalize(basis*(normal/max(scale2,vec3(1.e-10))));
    point=world.xyz;
    pivot=model[3].xyz;
    uv=tex;
    albedo=pigment;
    gl_Position=vp*world;
}
