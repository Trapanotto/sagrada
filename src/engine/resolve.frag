// Blend the new frame into the reprojected history. Every frame samples a
// different point inside each pixel, so edges and leaves converge.
in vec2 st;
out vec4 result;
uniform sampler2D frame,depth,history,drift;
uniform mat4 reproject;
uniform vec2 pixel,offset,screenSize;
uniform float weight,nearClip,farClip;
// How many points of the picture share one sample, along one edge. 1: every point has its own.
uniform float spacing;
// Whether the fourth channel of the history can hold a distance.
uniform bool deep;
uniform bool fresh,still;
vec3 toOpponent(vec3 c){
    return vec3(dot(c,vec3(.25,.5,.25)),.5*(c.r-c.b),dot(c,vec3(-.25,.5,-.25)));
}
vec3 toDisplay(vec3 c){
    float t=c.x-c.z;
    return vec3(t+c.y,c.x+c.z,t-c.y);
}
float metres(float z){
    return nearClip/(1.-z*(1.-nearClip/farClip));
}
float lanczos(vec2 d){
    // Two lobes, from the square of the distance alone.
    float x=min(dot(d,d),4.);
    float a=.4*x-1.,b=.25*x-1.;
    return (1.5625*a*a-.5625)*b*b;
}
// The fourth channel holds a distance in steps of four per cent, and how many
// pictures, up to seven, a point has already gathered.
float remember(float away,float seen){
    return deep?floor(clamp(log2(away+1.)*16.,0.,250.))*8.+min(seen,7.):1.;
}
vec3 past(vec2 uv){
    // Catmull-Rom in five fetches. Bilinear history would blur while walking.
    vec2 p=uv*screenSize,c=floor(p-.5)+.5,f=p-c;
    vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f);
    vec2 d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f);
    vec2 mid=b+d,m=(c+d/mid)/screenSize,l=(c-1.)/screenSize,h=(c+2.)/screenSize;
    vec4 sum=vec4(textureLod(history,m,0.).rgb,1.)*mid.x*mid.y;
    sum+=vec4(textureLod(history,vec2(l.x,m.y),0.).rgb,1.)*a.x*mid.y;
    sum+=vec4(textureLod(history,vec2(h.x,m.y),0.).rgb,1.)*e.x*mid.y;
    sum+=vec4(textureLod(history,vec2(m.x,l.y),0.).rgb,1.)*mid.x*a.y;
    sum+=vec4(textureLod(history,vec2(m.x,h.y),0.).rgb,1.)*mid.x*e.y;
    return max(sum.rgb/sum.a,vec3(0.));
}
void main(){
    vec2 at=st/pixel;
    ivec2 top=ivec2(round(1./pixel))-1;
    vec2 base=floor(at)+.5;
    vec3 color=vec3(0.),mean=vec3(0.),square=vec3(0.),low=vec3(9.),high=vec3(-9.);
    // The softer mean of the same samples, for places without a memory.
    vec3 soft=vec3(0.);
    float total=0.,all=0.,near=1.,closest=9.;
    bool wide=spacing>1.01;
    ivec2 nearest=ivec2(base);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 q=base+vec2(x,y);
        ivec2 tap=clamp(ivec2(floor(q)),ivec2(0),top);
        vec3 c=toOpponent(texelFetch(frame,tap,0).rgb);
        vec2 d=q+offset-at;
        float g=exp(-2.29*dot(d,d)),w=wide?lanczos(d):g;
        soft+=g*c;
        all+=g;
        closest=min(closest,dot(d,d));
        color+=w*c;
        total+=w;
        mean+=c;
        square+=c*c;
        low=min(low,c);
        high=max(high,c);
        float z=texelFetch(depth,tap,0).r;
        if(z<near){near=z;nearest=tap;}
    }
    color/=total;
    soft/=all;
    // The negative lobes may overshoot at an edge.
    if(wide)color=clamp(color,low,high);
    float away=deep?metres(near):1.;
    if(fresh){result=vec4(toDisplay(color),remember(away,1.));return;}
    if(still){result=vec4(mix(textureLod(history,st,0.).rgb,toDisplay(color),weight),remember(away,7.));return;}
    vec4 before=reproject*vec4(st*2.-1.,near*2.-1.,1.);
    vec2 uv=before.xy/before.w*.5+.5;
#ifdef MOVES
    vec2 own=texelFetch(drift,clamp(nearest,ivec2(0),top),0).xy;
#else
    const vec2 own=vec2(0.);
#endif
    uv+=own;
    if(before.w<=0.||any(greaterThan(abs(uv-.5),vec2(.5)))){result=vec4(toDisplay(soft),remember(away,1.));return;}
    vec3 old=toOpponent(past(uv));
    mean/=9.;
    float travel=length((uv-st)*screenSize);
    vec3 spread=sqrt(max(square/9.-mean*mean,vec3(0.)))*mix(1.45,1.05,min(1.,travel*.25));
    vec3 lo=max(low,mean-spread),hi=min(high,mean+spread);
    // Move towards the mean instead of clamping each channel, which shifts hue.
    vec3 center=.5*(lo+hi),half_=.5*(hi-lo)+.0006,delta=old-center;
    vec3 unit=abs(delta/half_);
    float excess=max(unit.x,max(unit.y,unit.z));
    // A railing thinner than a pixel is missing from every other sample. While
    // eye and object both rest, its history is right and the sample is not.
    // Clouds drift, the sky never rests.
    float rest=own==vec2(0.)&&near<1.?1.-smoothstep(.01,.12,travel):0.;
    if(excess>1.)old=mix(center+delta/excess,old,.86*rest);
    float share=weight,seen=7.;
    if(deep){
        float kept=texelFetch(history,min(ivec2(uv*screenSize),ivec2(screenSize)-1),0).a;
        seen=mod(kept,8.);
        // What stood in front a moment ago has left nothing to remember here.
        float stood=exp2((floor(kept/8.)+.5)/16.)-1.;
        // Reprojection starts with NDC w=1, so before.w is a ratio.
        // Convert it back to metres before testing a revealed background.
        float previousDepth=before.w*away;
        if(travel>.5&&previousDepth-stood>.17*previousDepth)seen=0.;
        // A new point takes the mean of its first pictures instead of clinging to the very first.
        share=max(share,1./(seen+1.));
    }
    if(wide){
        // A sample tells much about the point it falls on and little about the
        // neighbours. Those wait for their own, instead of blurring in its colour.
        float hit=exp(-2.*closest*spacing*spacing);
        float moved=min(1.,travel*.2);
        share*=mix(mix(.5,1.,hit),1.,.7*moved);
        color=mix(color,soft,.35+.4*moved);
        if(seen<.5)color=soft;
    }
    result=vec4(toDisplay(mix(old,color,share)),remember(away,seen+1.));
}
