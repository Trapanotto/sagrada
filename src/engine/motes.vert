uniform mat4 vp;
uniform float scale,clock;
out vec3 glow;
vec3 hash(uint n){
    uvec3 h=uvec3(n,n+52393u,n+99673u);
    h^=h>>16u;
    h*=0x7feb352du;
    h^=h>>15u;
    h*=0x846ca68bu;
    h^=h>>16u;
    return vec3(h)/4294967295.;
}
void main(){
    vec3 seed=hash(uint(gl_VertexID));
    vec3 p=(seed-vec3(.5,0.,1.))*vec3(45.,24.,75.);
    // Warm air carries the dust slowly around, never faster than a few centimetres a second.
    p+=.31*sin(clock*vec3(.071,.053,.063)*(.6+seed.zxy)+seed.yzx*41.);
    vec3 stain=projection(p);
    vec3 q=(roomMatrix*vec4(p,1.)).xyz*.5+.5;
    float visible=texture(daylight,vec3(q.xy,q.z-.000026));
    float d=length(p-eye);
    float strength=fract(seed.y*991.);
    glow=(stain+.08)*visible*smoothstep(.6,3.,d)*(1.-smoothstep(6.,28.,d))*(.42+strength*strength*1.32);
    glow*=hours.y;
    if(dot(stain,stain)<.001)glow*=.0;
    gl_Position=vp*vec4(p,1.);
    gl_PointSize=clamp(scale*(.003+.013*strength)/max(d,1.),1.21,4.1);
}
