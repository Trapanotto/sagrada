uniform vec2 sceneSize;
in vec2 st;
out vec4 result;
uniform sampler2D depth;
uniform mat4 invVP;
uniform float noiseOffset;
// March only up to the first opaque surface. Integrate in metres.
void main(){
    vec4 endPoint=invVP*vec4(st*2.-1.,texelFetch(depth,min(ivec2(st*sceneSize),ivec2(sceneSize)-1),0).r*2.-1.,1.);
    vec3 ray=endPoint.xyz/endPoint.w-eye;
    float distanceEye=length(ray);
    vec3 dir=ray/max(distanceEye,.001);
    float travel=min(56.,distanceEye);
    // Stop at the first exit from the glazed volume. Keep the original
    // sample positions, including their jitter, on the visible segment.
    vec3 stepRay=dir*(travel/float(MARCH));
    float jitter=fract(noiseOffset+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 density=vec3(0.);
    vec3 exitPlane=mix(vec3(-30.,-100.,-75.),vec3(30.,33.,0.),step(vec3(0.),dir));
    vec3 exitAt=(exitPlane-eye)/(stepRay+mix(vec3(-1.e-7),vec3(1.e-7),step(vec3(0.),dir)));
    float last=min(exitAt.x,min(exitAt.y,exitAt.z));
    for(int i=0;i<MARCH;i++){
        if(float(i)+jitter>last)break;
        vec3 p=eye+stepRay*(float(i)+jitter);
        if(p.y>33.||p.z< -75.||p.z>0.||abs(p.x)>30.)continue;
        // Shafts lose their edge on the way from the window: the sun is a disc and the air is never still.
        vec3 loose=vec3(0.,(fract(jitter*7.13+float(i)*.618)-.5)*1.9,(fract(jitter*3.71+float(i)*.382)-.5)*1.1);
        vec3 c=projection(p+loose);
        // Direct airlight from the open portal, blocked by real masonry and trees.
        if(p.z< -44.&&p.z> -75.){
            vec3 s=(sunMatrix*vec4(p+loose,1.)).xyz*.5+.5;
            density+=vec3(1.83,1.324,.74)*texture(skylight,s-vec3(0.,0.,.000017));
        }
        if(dot(c,c)<.001)continue;
        vec3 q=(roomMatrix*vec4(p+loose*.35,1.)).xyz*.5+.5;
        float light=texture(daylight,q-vec3(0.,0.,.000027));
        density+=light*(1.13*c+vec3(.13,.105,.08));
    }
    float phase=pow(max(dot(toSun,dir),0.),10.);
    // Integrate both portal and window light with the same step length.
    result=vec4(density*hours.y*travel*(26./float(MARCH))*(.000087+.00092*phase),1.);
}
