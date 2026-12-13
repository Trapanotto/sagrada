in vec2 st;
out vec4 result;
uniform sampler2D frame,depth,air,glow;
uniform vec2 pixel,extent;
uniform float exposure,weight,nearClip,farClip;
uniform bool shafts;
vec3 positionAt(vec2 uv){
    float d=texture(depth,uv).r;
    float z=nearClip/(1.-d*(1.-nearClip/farClip));
    return vec3((uv*2.-1.)*extent,1.)*z;
}
float occlusion(){
    // At a fractional render scale the output pixel may land exactly
    // between two depth texels. Anchor all taps at one texel centre so
    // opposite differences cannot sample the same depth or skip a row.
    vec2 center=(floor(st/pixel)+.5)*pixel;
    vec3 p=positionAt(center);
    if(p.z>142.)return 1.;
    vec3 a=positionAt(center+vec2(pixel.x,0.))-p,b=p-positionAt(center-vec2(pixel.x,0.));
    vec3 c=positionAt(center+vec2(0.,pixel.y))-p,d=p-positionAt(center-vec2(0.,pixel.y));
    vec3 normal=-normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    float amount=0.;
    vec2 spin=vec2(.87758,.47942);
    float radius=clamp(p.z*.056,.17,1.24);
    float stride=clamp(radius/(2.*extent.y*pixel.y*p.z),5.,96.);
    for(int i=0;i<18;i++){
        float f=(float(i)+1.)/18.;
        vec2 q=center+pixel*round(spin*(1.3+stride*f*f));
        vec3 delta=positionAt(q)-p;
        float s=max(length(delta),.001);
        amount+=max(dot(normal,delta)/s-.091,0.)*(1.-smoothstep(.12*radius,radius,s));
        spin=mat2(-.737369,.67549,-.67549,-.737369)*spin;
    }
    return max(.24,1.-amount*.158);
}
vec3 smoothEdges(){
    vec3 c=texture(frame,st).rgb;
    vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
    vec3 a=texture(frame,st-x).rgb,b=texture(frame,st+x).rgb;
    vec3 d=texture(frame,st-y).rgb,e=texture(frame,st+y).rgb;
    vec3 lin=vec3(.299,.587,.114);
    vec2 edge=vec2(dot(a-b,lin),dot(d-e,lin));
    float contrast=length(edge);
    if(contrast<.013+.091*dot(c,lin))return c;
    vec2 off=vec2(-edge.y,edge.x)/contrast*pixel;
    vec3 along=.5*(texture(frame,st+off*.827).rgb+texture(frame,st-off*.827).rgb);
    return mix(c,along,.48);
}
vec3 filmic(vec3 x){
    // Fit a per-channel filmic curve into the display range.
    vec3 roll=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
    return clamp(roll,0.,1.);
}
void main(){
    vec3 c=smoothEdges()*occlusion();
    if(shafts)c+=texture(air,st).rgb;
    c+=texture(glow,st).rgb*.158;
    vec2 lens=st*2.-1.;
    float vignette=1.-.187*dot(lens,lens);
    vec3 developed=filmic(max(c*exposure*vignette,vec3(0.)));
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    result=vec4(pow(developed,vec3(.45455))+grain*.009,weight);
}
