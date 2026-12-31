// Two shadows that maps of the whole building cannot resolve, both read from
// the depth picture. Red: how much of the sky a point sees between its
// neighbours. Green: whether something small stands between it and the sun.
in vec2 st;
out vec4 result;
uniform sampler2D frame,depth;
uniform vec2 pixel,extent;
uniform vec3 sunView;
#if DETAIL >= 3
uniform float bounceGain;
#endif
uniform float nearClip,farClip,turn,reach;
float metres(float d){
    return nearClip/(1.-d*(1.-nearClip/farClip));
}
vec3 positionAt(ivec2 p){
    float z=metres(texelFetch(depth,p,0).r);
    return vec3((((vec2(p)+.5)*pixel)*2.-1.)*extent,1.)*z;
}
void main(){
    ivec2 top=ivec2(round(1./pixel))-1;
    ivec2 at=min(ivec2(st/pixel),top);
    vec3 p=positionAt(at);
    result=vec4(1.);
    if(p.z>420.)return;
    float share=texelFetch(frame,at,0).a;
    if(share<0.)return;
    // A different pattern in every pixel and frame. The temporal filter turns
    // it into a smooth average.
    float noise=fract(52.982919*fract(dot(gl_FragCoord.xy+5.588238*mod(turn,64.),vec2(.06711056,.00583715))));
    vec3 a=positionAt(min(at+ivec2(1,0),top))-p,b=p-positionAt(max(at-ivec2(1,0),ivec2(0)));
    vec3 c=positionAt(min(at+ivec2(0,1),top))-p,d=p-positionAt(max(at-ivec2(0,1),ivec2(0)));
    // The outermost pixels have a neighbour on one side only.
    if(at.x==top.x)a=b;
    if(at.x==0)b=a;
    if(at.y==top.y)c=d;
    if(at.y==0)d=c;
    vec3 n=-normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    vec3 v=-normalize(p);

    // Ground truth ambient occlusion: find the horizon on both sides of the
    // pixel in a few slices and integrate the open part under the cosine.
    float radius=clamp(p.z*.075,.28,2.6);
    float pixels=min(radius/(2.*extent.y*pixel.y*p.z),110.);
    float open=0.;
#if DETAIL >= 3
    // Integrate nearby radiance over newly obscured parts of the hemisphere.
    // The same horizon samples supply distance, orientation and visibility.
    vec3 incoming=vec3(0.);
    float gain=bounceGain*(1.-smoothstep(24.,65.,p.z));
#endif
    if(pixels>1.5){
        for(int i=0;i<SLICES;i++){
            float phi=3.1415927/float(SLICES)*(float(i)+noise);
            vec2 dir=vec2(cos(phi),sin(phi));
            vec3 line=vec3(dir,0.);
            vec3 side=line-dot(line,v)*v,axis=normalize(cross(line,v));
            vec3 flat_=n-axis*dot(n,axis);
            float size=max(length(flat_),.0001);
            float gamma=sign(dot(side,flat_))*acos(clamp(dot(flat_,v)/size,-1.,1.));
            vec2 low=vec2(cos(gamma+1.5707963),cos(gamma-1.5707963));
            vec2 horizon=low;
            for(int j=0;j<STEPS;j++){
                float f=(float(j)+fract(noise*7.13+float(i)*.5))/float(STEPS);
                float off=1.2+pixels*f*f;
                for(int k=0;k<2;k++){
                    ivec2 q=at+ivec2(round(dir*(k==0?off:-off)));
                    if(any(lessThan(q,ivec2(0)))||any(greaterThan(q,top)))continue;
                    vec3 delta=positionAt(q)-p;
                    float far=length(delta);
                    float near=clamp(1.25-1.25*far/radius,0.,1.);
                    float h=mix(low[k],dot(delta,v)/max(far,.0001),near);
#if DETAIL >= 3
                    if(gain>0.&&h>horizon[k]){
                        float cosine=max(0.,dot(n,delta)/max(far,.0001)-.05);
                        vec3 light=max(vec3(0.),texelFetch(frame,q,0).rgb);
                        // Limit the influence of isolated specular highlights.
                        incoming+=(h-horizon[k])*cosine*light/(.22+max(light.r,max(light.g,light.b)));
                    }
#endif
                    horizon[k]=max(horizon[k],h);
                }
            }
            float h0=acos(clamp(horizon.x,-1.,1.)),h1=-acos(clamp(horizon.y,-1.,1.));
            h0=gamma+min(h0-gamma,1.5707963);
            h1=gamma+max(h1-gamma,-1.5707963);
            float s=sin(gamma),k=cos(gamma);
            open+=size*.25*((k+2.*h0*s-cos(2.*h0-gamma))+(k+2.*h1*s-cos(2.*h1-gamma)));
        }
        open=clamp(open/float(SLICES),0.,1.);
    }else open=1.;
    float fade=1.-smoothstep(260.,420.,p.z);

    // A short walk towards the sun closes the gap that shadow maps leave
    // under mouldings, railings and leaves.
    float blocked=0.;
    if(share>.02&&p.z<reach){
        float length_=clamp(p.z*.022,.09,.75);
        vec3 start=p+n*(.0025+p.z*.0011);
        const int steps=CONTACT;
        for(int i=0;i<steps;i++){
            float f=(float(i)+noise)/float(steps);
            vec3 q=start+sunView*length_*(f*f*.85+.15*f+.012);
            if(q.z<=nearClip)break;
            vec2 uv=q.xy/(q.z*extent)*.5+.5;
            if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
            float z=metres(texelFetch(depth,min(ivec2(uv/pixel),top),0).r);
            float gap=q.z-z;
            // Only thin things close by. A wall in the foreground is not between.
            if(gap>.002+p.z*.0009&&gap<.05+length_*.55){
                blocked=1.-smoothstep(.55,1.,f);
                break;
            }
        }
        blocked*=1.-smoothstep(reach*.67,reach,p.z);
    }
#if DETAIL >= 3
    vec3 returned=min(vec3(1.-open),incoming*(.52*gain/float(SLICES)));
    result=vec4(mix(vec3(1.),open+returned,fade),1.-blocked);
#else
    result=vec4(mix(1.,open,fade),1.-blocked,0.,1.);
#endif
}
