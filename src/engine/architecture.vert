layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 tex;
layout(location=3) in vec3 pigment;
layout(location=4) in mat4 moving;
// Most objects never move. Their matrices rest in a texture, 512 to a row.
layout(location=8) in uint ticket;
// Lift cabins and doors: where each part stood one frame ago.
layout(location=9) in mat4 formerly;
uniform bool rides;
uniform mat4 priorVP;
// Length of the last frame, 0 where nobody asks for the movement.
uniform float elapsed;
out vec2 drift;
uniform highp sampler2D shelf;
uniform bool shelved;
uniform mat4 vp;
// Seconds since the visit began, and whether this material bends in the wind.
// Less than 0: a card that shows a distant tree, from as many sides as the number says.
uniform float clock,sway;
uniform vec3 eye;
out vec3 card;
invariant gl_Position;
out vec3 point,N0,albedo;
out vec2 uv;
flat out vec3 pivot;
// A broad gust crosses the square, each spray adds its own faster tremble.
// Leaves and blades stay attached: the motion grows from the stem outwards.
vec3 breeze(vec3 p,vec3 root,float kind,float clock){
    if(kind>1.5&&kind<4.5)return vec3(0.,.0035*sin(clock*.9+root.x*3.1+root.z*2.3),0.);
    if(kind>10.5&&kind<13.5)return vec3(0.);
    float reach=root.y<.35?clamp(p.y,0.,1.6):min(length(p-root),1.6);
    float front=dot(p.xz,vec2(.079,.053));
    float gust=.5+.5*sin(clock*.43-front)*sin(clock*.17+front*.61+1.3);
    float phase=root.x*1.7+root.z*2.3+root.y*1.1;
    vec2 lean=vec2(.83,.55)*(gust*.055+.014*sin(clock*1.31+phase));
#if DETAIL >= 1
    // The slower crosswind reaches the upper branches first.
    float crosswind=sin(clock*.87-front*2.3+p.y*.31);
    lean+=vec2(-.55,.83)*(.021*crosswind*gust);
#if DETAIL >= 2
    phase+=.54*crosswind+dot(p.xz-root.xz,vec2(.83,-.51));
#endif
#endif
    vec3 tremble=vec3(sin(clock*3.7+phase+p.y*2.1),.8*sin(clock*4.6+phase*1.3+p.x*2.7),cos(clock*3.1+phase*.7+p.x*1.9));
    return reach*(vec3(lean.x,-.3*gust*.055,lean.y)+tremble*.0085*(.35+gust));
}
void main(){
    mat4 model=moving;
    if(shelved){
        ivec2 at=ivec2(int(ticket&511u)*4,int(ticket>>9));
        model=mat4(texelFetch(shelf,at,0),texelFetch(shelf,at+ivec2(1,0),0),texelFetch(shelf,at+ivec2(2,0),0),texelFetch(shelf,at+ivec2(3,0),0));
    }
    vec4 world=model*vec4(position,1.);
    mat3 basis=mat3(model);
    vec3 scale2=vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    N0=normalize(basis*(normal/max(scale2,vec3(1.e-10))));
    vec3 rest=world.xyz;
    if(sway>0.)world.xyz+=breeze(rest,model[3].xyz,tex.x,clock);
    card=vec3(0.);
    if(sway<0.){
        // Turn the card to the eye and take the picture made from this side of the tree.
        vec2 to=normalize(eye.xz-model[3].xz+vec2(1.e-4,0.));
        float a=atan(dot(to,normalize(model[2].xz)),dot(to,normalize(model[0].xz)))/6.2831853;
        float side=mod(floor(a*-sway+.5),-sway);
        world.xyz=model[3].xyz+vec3(to.y,0.,-to.x)*position.x*sqrt(scale2.x)+vec3(0.,position.y*sqrt(scale2.y),0.);
        card=vec3((side+tex.x)/-sway,tex.y,1.);
    }
    point=world.xyz;
    pivot=model[3].xyz;
    // One place on a leaf stands for all of them.
    uv=sway<0.?vec2(18.7,.5):tex;
    albedo=pigment;
    gl_Position=vp*world;
    drift=vec2(0.);
    if(elapsed>0.&&(rides||sway>0.&&gl_Position.w<60.)){
        vec3 was=rides?(formerly*vec4(position,1.)).xyz:rest+breeze(rest,model[3].xyz,tex.x,clock-elapsed);
        vec4 a=priorVP*world,b=priorVP*vec4(was,1.);
        if(a.w>.05&&b.w>.05)drift=.5*(b.xy/b.w-a.xy/a.w);
    }
}
