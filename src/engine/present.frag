// Restore the local contrast that the temporal filter softens, then add grain.
in vec2 st;
out vec4 result;
uniform sampler2D frame;
uniform float crisp,refinement;
uniform sampler2D initial;
void main(){
    ivec2 p=ivec2(gl_FragCoord.xy),top=textureSize(frame,0)-1;
    vec3 c=texelFetch(frame,p,0).rgb;
    vec3 a=texelFetch(frame,clamp(p+ivec2(1,0),ivec2(0),top),0).rgb;
    vec3 b=texelFetch(frame,clamp(p-ivec2(1,0),ivec2(0),top),0).rgb;
    vec3 d=texelFetch(frame,clamp(p+ivec2(0,1),ivec2(0),top),0).rgb;
    vec3 e=texelFetch(frame,clamp(p-ivec2(0,1),ivec2(0),top),0).rgb;
    vec3 low=min(c,min(min(a,b),min(d,e))),high=max(c,max(max(a,b),max(d,e)));
    vec3 room=sqrt(clamp(min(low,1.-high)/max(high,.001),0.,1.));
    vec3 k=-crisp*room;
    vec3 sharp=(c+k*(a+b+d+e))/(1.+4.*k);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    result=vec4(clamp(sharp,low,high)+grain*.009,1.);
    if(refinement<1.){
        // The early sky is a CSS gradient, absent from the copied GL buffer.
        vec4 base=texture(initial,st);
        vec3 sky=mix(vec3(.914,.773,.596),vec3(1.,.914,.773),min(1.,st.y/.24));
        sky=mix(sky,vec3(.318,.545,.761),max(0.,(st.y-.24)/.76));
        result=mix(vec4(mix(sky,base.rgb,base.a),1.),result,smoothstep(0.,1.,refinement));
    }
}
